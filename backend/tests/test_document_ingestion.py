import pytest

from sqlalchemy import select

import app.services.document_ingestion as ingestion
import app.services.embed_existing_chunks as embedding_service

from app.models.deleted_document import DeletedDocument
from app.models.knowledge import Document, DocumentChunk


TEST_DOCUMENT_ID = "INGEST-TEST-01"


def sample_document(
    content="# Travel policy\n\nOriginal test content",
):
    return {
        "document_id": TEST_DOCUMENT_ID,
        "title": "Ingestion Test Document",
        "version": "1.0",
        "access_level": "employee",
        "active": True,
        "file_name": "ingestion_test.txt",
        "content": content,
    }


@pytest.fixture
def ingestion_environment(test_session_factory, monkeypatch):
    monkeypatch.setattr(
        ingestion,
        "SessionLocal",
        test_session_factory,
    )

    db = test_session_factory()

    try:
        existing = db.scalar(
            select(Document).where(
                Document.document_id == TEST_DOCUMENT_ID
            )
        )

        if existing is not None:
            db.delete(existing)

        deleted_marker = db.get(
            DeletedDocument,
            TEST_DOCUMENT_ID,
        )

        if deleted_marker is not None:
            db.delete(deleted_marker)

        db.commit()

    finally:
        db.close()

    yield test_session_factory

    db = test_session_factory()

    try:
        existing = db.scalar(
            select(Document).where(
                Document.document_id == TEST_DOCUMENT_ID
            )
        )

        if existing is not None:
            db.delete(existing)

        deleted_marker = db.get(
            DeletedDocument,
            TEST_DOCUMENT_ID,
        )

        if deleted_marker is not None:
            db.delete(deleted_marker)

        db.commit()

    finally:
        db.close()


def test_new_document_uses_manifest_metadata(
    ingestion_environment,
    monkeypatch,
):
    monkeypatch.setattr(
        embedding_service,
        "generate_embeddings",
        lambda texts: [[0.0] * 384 for _ in texts],
    )
    monkeypatch.setattr(
        ingestion,
        "load_documents",
        lambda: [sample_document()],
    )

    ingestion.ingest_documents()

    db = ingestion_environment()

    try:
        document = db.query(Document).filter(
            Document.document_id == TEST_DOCUMENT_ID
        ).one()

        chunk = db.query(DocumentChunk).filter(
            DocumentChunk.document_id == document.id
        ).one()

        assert document.access_level == "employee"
        assert document.active is True

        assert chunk.chunk_metadata["section_heading"] == "Travel policy"
        assert chunk.chunk_metadata["trust_level"] == "trusted"
        assert list(chunk.embedding) == [0.0] * 384
        assert chunk.chunk_metadata["embedding_dimension"] == 384

    finally:
        db.close()


def test_reingestion_preserves_admin_metadata(
    ingestion_environment,
    monkeypatch,
):
    db = ingestion_environment()

    try:
        document = Document(
            document_id=TEST_DOCUMENT_ID,
            title="Old title",
            version="1.0",
            access_level="admin",
            active=False,
            file_name="old.txt",
        )

        db.add(document)
        db.commit()

    finally:
        db.close()

    monkeypatch.setattr(
        ingestion,
        "load_documents",
        lambda: [sample_document()],
    )
    monkeypatch.setattr(
        embedding_service,
        "generate_embeddings",
        lambda texts: [[0.0] * 384 for _ in texts],
    )

    ingestion.ingest_documents()

    db = ingestion_environment()

    try:
        document = db.query(Document).filter(
            Document.document_id == TEST_DOCUMENT_ID
        ).one()

        chunk = db.query(DocumentChunk).filter(
            DocumentChunk.document_id == document.id
        ).one()

        assert document.title == "Ingestion Test Document"
        assert document.access_level == "admin"
        assert document.active is False

        assert chunk.chunk_metadata["access_level"] == "admin"
        assert chunk.chunk_metadata["active"] is False
        assert chunk.chunk_metadata["section_heading"] == "Travel policy"
        assert chunk.chunk_metadata["trust_level"] == "trusted"

    finally:
        db.close()


def test_unchanged_content_preserves_embedding(
    ingestion_environment,
    monkeypatch,
):
    db = ingestion_environment()

    try:
        document = Document(
            document_id=TEST_DOCUMENT_ID,
            title="Ingestion Test Document",
            version="1.0",
            access_level="employee",
            active=True,
            file_name="ingestion_test.txt",
        )

        db.add(document)
        db.flush()

        content = "# Travel policy\n\nOriginal test content"

        db.add(
            DocumentChunk(
                document_id=document.id,
                chunk_index=0,
                content=content,
                embedding=[0.1, 0.2],
                chunk_metadata={},
            )
        )

        db.commit()

    finally:
        db.close()

    monkeypatch.setattr(
        ingestion,
        "load_documents",
        lambda: [sample_document()],
    )
    monkeypatch.setattr(
        embedding_service,
        "generate_embeddings",
        lambda texts: [[0.0] * 384 for _ in texts],
    )

    ingestion.ingest_documents()

    db = ingestion_environment()

    try:
        chunk = db.query(DocumentChunk).join(Document).filter(
            Document.document_id == TEST_DOCUMENT_ID
        ).one()

        assert chunk.embedding is not None
        assert list(chunk.embedding) == pytest.approx([0.1, 0.2])

        assert chunk.chunk_metadata["section_heading"] == "Travel policy"
        assert chunk.chunk_metadata["trust_level"] == "trusted"

    finally:
        db.close()


def test_changed_content_regenerates_embedding(
    ingestion_environment,
    monkeypatch,
):
    db = ingestion_environment()

    try:
        document = Document(
            document_id=TEST_DOCUMENT_ID,
            title="Ingestion Test Document",
            version="1.0",
            access_level="employee",
            active=True,
            file_name="ingestion_test.txt",
        )

        db.add(document)
        db.flush()

        db.add(
            DocumentChunk(
                document_id=document.id,
                chunk_index=0,
                content="Old document content",
                embedding=[0.1, 0.2],
                chunk_metadata={},
            )
        )

        db.commit()

    finally:
        db.close()

    monkeypatch.setattr(
        ingestion,
        "load_documents",
        lambda: [
            sample_document(
                "# Travel policy\n\nUpdated document content"
            )
        ],
    )
    monkeypatch.setattr(
        embedding_service,
        "generate_embeddings",
        lambda texts: [[0.0] * 384 for _ in texts],
    )

    ingestion.ingest_documents()

    db = ingestion_environment()

    try:
        chunk = db.query(DocumentChunk).join(Document).filter(
            Document.document_id == TEST_DOCUMENT_ID
        ).one()

        assert chunk.content == (
            "# Travel policy\n\nUpdated document content"
        )
        assert list(chunk.embedding) == [0.0] * 384

        assert chunk.chunk_metadata["section_heading"] == "Travel policy"
        assert chunk.chunk_metadata["trust_level"] == "trusted"
        assert chunk.chunk_metadata["embedding_dimension"] == 384

    finally:
        db.close()

def test_deleted_document_is_not_recreated_during_ingestion(
    ingestion_environment,
    monkeypatch,
):
    db = ingestion_environment()

    try:
        # Register a tombstone for the test document.
        db.add(
            DeletedDocument(
                document_id=TEST_DOCUMENT_ID,
                deleted_by=None,
            )
        )
        db.commit()

    finally:
        db.close()

    # The fixture loader still returns the document.
    monkeypatch.setattr(
        ingestion,
        "load_documents",
        lambda: [sample_document()],
    )

    # Embedding must not be attempted for a deleted document.
    def fail_if_embeddings_are_generated(texts):
        pytest.fail(
            "Embeddings should not be generated for a deleted document."
        )

    monkeypatch.setattr(
        embedding_service,
        "generate_embeddings",
        fail_if_embeddings_are_generated,
    )

    ingestion.ingest_documents()

    db = ingestion_environment()

    try:
        document = db.scalar(
            select(Document).where(
                Document.document_id == TEST_DOCUMENT_ID
            )
        )

        assert document is None

        chunks = db.scalars(
            select(DocumentChunk)
        ).all()

        assert all(
            chunk.document_id != TEST_DOCUMENT_ID
            for chunk in chunks
        )

        deleted_marker = db.get(
            DeletedDocument,
            TEST_DOCUMENT_ID,
        )

        assert deleted_marker is not None
        assert deleted_marker.document_id == TEST_DOCUMENT_ID

    finally:
        db.close()
