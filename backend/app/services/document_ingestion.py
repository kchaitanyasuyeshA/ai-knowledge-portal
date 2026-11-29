
from collections import defaultdict

from sqlalchemy import select

from app.core.database import SessionLocal
from app.models.deleted_document import DeletedDocument
from app.models.knowledge import Document, DocumentChunk
from app.services.document_loader import load_documents
from app.services.chunking import chunk_documents
from app.services.embed_existing_chunks import embed_missing_chunks


def ingest_documents():
    db = SessionLocal()

    try:
        # Step 0: Exclude documents previously deleted by an administrator.
        deleted_document_ids = set(
            db.scalars(
                select(DeletedDocument.document_id)
            ).all()
        )

        documents = [
            item
            for item in load_documents()
            if item["document_id"] not in deleted_document_ids
        ]

        chunks = chunk_documents(documents)

        chunks_by_document = defaultdict(list)

        for chunk in chunks:
            chunks_by_document[chunk["document_id"]].append(chunk)

        document_rows = {}

        # Step 1: Insert or update document metadata.
        for item in documents:
            document = db.scalar(
                select(Document).where(
                    Document.document_id == item["document_id"]
                )
            )

            if document is None:
                document = Document(
                    document_id=item["document_id"],
                    title=item["title"],
                    version=str(item["version"]),
                    access_level=item["access_level"],
                    active=item["active"],
                    file_name=item["file_name"],
                )
                db.add(document)
            else:
                # Preserve admin-managed access_level and active.
                document.title = item["title"]
                document.version = str(item["version"])
                document.file_name = item["file_name"]

            document_rows[item["document_id"]] = document

        # Ensure newly inserted documents have database IDs.
        db.flush()

        # Step 2: Insert or update document chunks.
        for document_id, document_chunks in chunks_by_document.items():
            document = document_rows[document_id]

            existing_chunks = db.scalars(
                select(DocumentChunk).where(
                    DocumentChunk.document_id == document.id
                )
            ).all()

            existing_by_index = {
                chunk.chunk_index: chunk
                for chunk in existing_chunks
            }

            expected_indices = set()

            for item in document_chunks:
                index = item["chunk_index"]
                expected_indices.add(index)

                metadata = {
                    "source_document_id": document_id,
                    "title": document.title,
                    "version": document.version,
                    "access_level": document.access_level,
                    "active": document.active,
                    "file_name": document.file_name,
                    "section_heading": item["section_heading"],
                    "trust_level": item["trust_level"],
                }

                existing = existing_by_index.get(index)

                if existing is None:
                    db.add(
                        DocumentChunk(
                            document_id=document.id,
                            chunk_index=index,
                            content=item["content"],
                            embedding=None,
                            chunk_metadata=metadata,
                        )
                    )
                else:
                    # Preserve embeddings when content is unchanged.
                    if existing.content != item["content"]:
                        existing.embedding = None

                    existing.content = item["content"]
                    existing.chunk_metadata = metadata

            # Remove obsolete chunks if a document has changed.
            for index, existing in existing_by_index.items():
                if index not in expected_indices:
                    db.delete(existing)

        # Flush pending chunks so the embedding query includes new rows.
        db.flush()

        # Step 3: Embed all new or changed chunks before they become searchable.
        embed_missing_chunks(db)

        # Step 4: Commit documents, chunks, and embeddings together.
        db.commit()

        # Step 5: Report database counts.
        document_count = len(
            db.scalars(select(Document)).all()
        )
        chunk_count = len(
            db.scalars(select(DocumentChunk)).all()
        )

        print("\nDOCUMENT INGESTION SUCCESSFUL")
        print("=" * 45)
        print(f"Documents in database: {document_count}")
        print(f"Chunks in database: {chunk_count}")
        print(f"Deleted fixture documents skipped: {len(deleted_document_ids)}")
        print("\nDocument status:")

        for document in db.scalars(
            select(Document).order_by(Document.document_id)
        ).all():
            print(
                f"{document.document_id} | "
                f"Active: {document.active} | "
                f"Access: {document.access_level}"
            )

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


if __name__ == "__main__":
    ingest_documents()
