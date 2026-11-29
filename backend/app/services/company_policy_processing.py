
from datetime import datetime, timezone

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.knowledge import Document, DocumentChunk
from app.services.chunking import split_text_with_metadata
from app.services.company_policy_files import (
    extract_policy_text,
    get_policy_file_path,
)
from app.services.embedding_service import generate_embeddings


MAX_EXTRACTED_TEXT_LENGTH = 500_000
CHUNK_SIZE = 1200
CHUNK_OVERLAP = 150


def process_company_policy(
    db: Session,
    policy: Document,
) -> int:
    """
    Extract, chunk, and embed a company policy.

    The caller owns the database transaction and must commit
    after successful processing.

    Returns:
        Number of chunks created.
    """

    if policy.document_type != "policy":
        raise ValueError(
            "Only company policy documents can use this processor."
        )

    if not policy.storage_key:
        raise ValueError(
            "The policy does not have a stored file."
        )

    if policy.publication_status == "published":
        raise ValueError(
            "A published policy cannot be reprocessed."
        )

    # 1. Locate the original uploaded file.
    file_path = get_policy_file_path(
        policy.storage_key
    )

    # 2. Extract readable text.
    extracted_text = extract_policy_text(file_path)

    if len(extracted_text) > MAX_EXTRACTED_TEXT_LENGTH:
        raise ValueError(
            "Extracted policy text exceeds the 500,000-character limit."
        )

    # 3. Split text while preserving section metadata.
    chunks = split_text_with_metadata(
        extracted_text,
        chunk_size=CHUNK_SIZE,
        overlap=CHUNK_OVERLAP,
    )

    if not chunks:
        raise ValueError(
            "No processable text chunks were generated."
        )

    # 4. Generate embeddings before changing existing chunks.
    chunk_contents = [
        chunk["content"]
        for chunk in chunks
    ]

    embeddings = generate_embeddings(chunk_contents)

    if len(embeddings) != len(chunks):
        raise ValueError(
            "Embedding count does not match policy chunk count."
        )

    # 5. Validate embedding dimensions.
    for index, embedding in enumerate(embeddings):
        if len(embedding) != settings.EMBEDDING_DIMENSION:
            raise ValueError(
                f"Invalid embedding dimension for policy chunk {index}."
            )

    # 6. Replace any previous chunks for this policy.
    db.execute(
        delete(DocumentChunk).where(
            DocumentChunk.document_id == policy.id
        )
    )

    # 7. Save chunks and their metadata.
    policy_chunks = []

    for index, (chunk, embedding) in enumerate(
        zip(chunks, embeddings)
    ):
        metadata = {
            "section_heading": chunk["section_heading"],
            "trust_level": chunk["trust_level"],
            "source_type": "company_policy",
            "embedding_model": settings.EMBEDDING_MODEL,
            "embedding_dimension": len(embedding),
        }

        policy_chunks.append(
            DocumentChunk(
                document_id=policy.id,
                chunk_index=index,
                content=chunk["content"],
                embedding=embedding,
                chunk_metadata=metadata,
            )
        )

    db.add_all(policy_chunks)

    # 8. Mark processing as successful.
    policy.processed_at = datetime.now(timezone.utc)
    policy.publication_status = "ready"

    return len(policy_chunks)
