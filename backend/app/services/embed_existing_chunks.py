
from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.config import settings
from app.models.knowledge import DocumentChunk
from app.services.embedding_service import generate_embeddings


def embed_missing_chunks(db) -> int:
    """Generate embeddings for all chunks that do not have one."""
    chunks = db.scalars(
        select(DocumentChunk)
        .where(DocumentChunk.embedding.is_(None))
        .order_by(
            DocumentChunk.document_id,
            DocumentChunk.chunk_index,
        )
    ).all()

    if not chunks:
        return 0

    print(f"Chunks requiring embeddings: {len(chunks)}")

    embeddings = generate_embeddings([
        chunk.content for chunk in chunks
    ])

    if len(embeddings) != len(chunks):
        raise ValueError("Embedding count does not match chunk count.")

    for chunk, embedding in zip(chunks, embeddings):
        if len(embedding) != settings.EMBEDDING_DIMENSION:
            raise ValueError(
                f"Invalid embedding dimension for chunk {chunk.id}"
            )

        chunk.embedding = embedding

        metadata = dict(chunk.chunk_metadata or {})
        metadata["embedding_model"] = settings.EMBEDDING_MODEL
        metadata["embedding_dimension"] = len(embedding)
        chunk.chunk_metadata = metadata

    return len(chunks)


def embed_existing_chunks():
    db = SessionLocal()

    try:
        processed_count = embed_missing_chunks(db)
        if not processed_count:
            print("All document chunks already have embeddings.")
            return

        db.commit()

        print("\nEMBEDDING GENERATION SUCCESSFUL")
        print("=" * 45)
        print(f"Processed chunks: {processed_count}")
        print(f"Embedding dimension: {settings.EMBEDDING_DIMENSION}")
        print(f"Embedding model: {settings.EMBEDDING_MODEL}")

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    embed_existing_chunks()
