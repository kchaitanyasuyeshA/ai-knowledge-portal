
import re

from sqlalchemy import func, or_, select

from app.core.database import SessionLocal
from app.services.embedding_service import generate_embedding
from app.models.knowledge import Document, DocumentChunk


def _build_base_statement(user_role: str):
    """
    Build the shared security-filtered document query.
    """

    statement = (
        select(DocumentChunk, Document)
        .join(
            Document,
            DocumentChunk.document_id == Document.id,
        )
        .where(
            Document.active.is_(True),
            DocumentChunk.embedding.is_not(None),
            DocumentChunk.chunk_metadata["trust_level"].astext
            == "trusted",
            or_(
                Document.document_type != "policy",
                Document.publication_status == "published",
            ),
        )
    )

    if user_role == "employee":
        statement = statement.where(
            Document.access_level == "employee"
        )
    else:
        statement = statement.where(
            Document.access_level.in_(["employee", "admin"])
        )

    return statement


def _format_chunk(chunk, document, **extra_fields) -> dict:
    """
    Convert a database chunk into the retrieval response format.
    """

    result = {
        "document_id": document.document_id,
        "title": document.title,
        "version": document.version,
        "chunk_index": chunk.chunk_index,
        "access_level": document.access_level,
        "trust_level": chunk.chunk_metadata.get("trust_level"),
        "content": chunk.content,
    }

    result.update(extra_fields)

    return result


def _reciprocal_rank_fusion(
    semantic_results: list[dict],
    keyword_results: list[dict],
    top_k: int,
    rrf_constant: int = 60,
) -> list[dict]:
    """
    Combine semantic and keyword rankings using RRF.
    """

    combined = {}

    for ranking in (semantic_results, keyword_results):
        for rank, item in enumerate(ranking, start=1):
            key = (
                item["document_id"],
                item["version"],
                item["chunk_index"],
            )

            if key not in combined:
                combined[key] = {
                    **item,
                    "rrf_score": 0.0,
                }

            combined[key]["rrf_score"] += (
                1.0 / (rrf_constant + rank)
            )

    ranked_results = sorted(
        combined.values(),
        key=lambda item: item["rrf_score"],
        reverse=True,
    )

    return ranked_results[:top_k]


def retrieve_relevant_chunks(
    question: str,
    user_role: str = "employee",
    top_k: int = 5,
) -> list[dict]:
    """
    Retrieve relevant active, trusted document chunks using
    semantic search and PostgreSQL full-text search.

    Access rules:
    - Employees can retrieve employee documents only.
    - Administrators can retrieve employee and admin documents.
    - Inactive documents are never retrieved.
    - Only explicitly trusted chunks are retrieved.
    """

    if not question or not question.strip():
        raise ValueError("Question cannot be empty.")

    if user_role not in {"employee", "admin"}:
        raise ValueError("Invalid user role.")

    if not 1 <= top_k <= 20:
        raise ValueError("top_k must be between 1 and 20.")

    clean_question = question.strip()
    query_embedding = generate_embedding(clean_question)

    db = SessionLocal()

    try:
        # 1. Semantic retrieval using pgvector.
        distance = DocumentChunk.embedding.cosine_distance(
            query_embedding
        ).label("distance")

        semantic_statement = (
            _build_base_statement(user_role)
            .add_columns(distance)
            .order_by(distance.asc())
            .limit(top_k)
        )

        semantic_rows = db.execute(
            semantic_statement
        ).all()

        semantic_results = []

        for rank, (chunk, document, cosine_distance) in enumerate(
            semantic_rows,
            start=1,
        ):
            semantic_results.append(
                _format_chunk(
                    chunk,
                    document,
                    similarity_score=round(
                        1 - float(cosine_distance), 4
                    ),
                    semantic_rank=rank,
                )
            )

        # 2. Keyword retrieval using PostgreSQL full-text search.
        search_vector = func.to_tsvector(
            "english",
            DocumentChunk.content,
        )

        search_query = func.websearch_to_tsquery(
            "english",
            clean_question,
        )

        keyword_score = func.ts_rank_cd(
            search_vector,
            search_query,
        ).label("keyword_score")

        keyword_statement = (
            _build_base_statement(user_role)
            .add_columns(keyword_score)
            .where(
                search_vector.bool_op("@@")(search_query)
            )
            .order_by(keyword_score.desc())
            .limit(top_k)
        )

        keyword_rows = db.execute(
            keyword_statement
        ).all()

        keyword_results = []

        for rank, (chunk, document, score) in enumerate(
            keyword_rows,
            start=1,
        ):
            keyword_results.append(
                _format_chunk(
                    chunk,
                    document,
                    keyword_score=round(float(score), 6),
                    keyword_rank=rank,
                )
            )

        # 3. Combine both rankings using RRF.
        return _reciprocal_rank_fusion(
            semantic_results=semantic_results,
            keyword_results=keyword_results,
            top_k=top_k,
        )

    finally:
        db.close()


if __name__ == "__main__":
    test_questions = [
        "How many annual leave days do employees receive?",
        "How do I request VPN access?",
        "What is the daily local travel reimbursement limit?",
        "What are the support working hours?",
    ]

    for question in test_questions:
        print("\n" + "=" * 65)
        print(f"QUESTION: {question}")
        print("=" * 65)

        results = retrieve_relevant_chunks(
            question=question,
            user_role="employee",
            top_k=3,
        )

        for result in results:
            print(
                f"\nSource: {result['document_id']} "
                f"| {result['title']} "
                f"| Version: {result['version']}"
            )
            print(f"Chunk: {result['chunk_index']}")
            print(f"Trust level: {result['trust_level']}")
            print(f"RRF score: {result['rrf_score']:.6f}")
            print(f"Content: {result['content']}")
