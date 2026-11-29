
import pytest
from sqlalchemy import select

from app.models.knowledge import Document, DocumentChunk
import app.services.retrieval_service as retrieval_service


TEST_EMBEDDING = [1.0] + [0.0] * 383

TEST_DOCUMENT_IDS = ["D01", "D02", "D06"]


def remove_test_documents(db):
    documents = db.scalars(
        select(Document).where(
            Document.document_id.in_(TEST_DOCUMENT_IDS)
        )
    ).all()

    for document in documents:
        db.query(DocumentChunk).filter(
            DocumentChunk.document_id == document.id
        ).delete(synchronize_session=False)

        db.delete(document)

    db.commit()


@pytest.fixture
def retrieval_test_data(test_session_factory, monkeypatch):
    monkeypatch.setattr(
        retrieval_service,
        "SessionLocal",
        test_session_factory,
    )

    monkeypatch.setattr(
        retrieval_service,
        "generate_embedding",
        lambda question: TEST_EMBEDDING,
    )

    db = test_session_factory()

    try:
        remove_test_documents(db)

        test_documents = [
            {
                "document_id": "D01",
                "title": "Employee Welcome Guide",
                "version": "1.0",
                "access_level": "employee",
                "active": True,
                "file_name": "D01_welcome.md",
                "content": "Employee welcome and onboarding information.",
            },
            {
                "document_id": "D02",
                "title": "Old Annual Leave Policy",
                "version": "1.0",
                "access_level": "employee",
                "active": False,
                "file_name": "D02_leave_v1.md",
                "content": "Old annual leave entitlement information.",
            },
            {
                "document_id": "D06",
                "title": "Administrator Emergency Operations",
                "version": "1.0",
                "access_level": "admin",
                "active": True,
                "file_name": "D06_admin_operations.md",
                "content": "Administrator emergency drill information.",
            },
        ]

        # Create documents and their trusted chunks.
        for item in test_documents:
            document = Document(
                document_id=item["document_id"],
                title=item["title"],
                version=item["version"],
                access_level=item["access_level"],
                active=item["active"],
                file_name=item["file_name"],
            )

            db.add(document)
            db.flush()

            chunk = DocumentChunk(
                document_id=document.id,
                chunk_index=0,
                content=item["content"],
                embedding=TEST_EMBEDDING,
                chunk_metadata={
                    "source": "pytest",
                    "trust_level": "trusted",
                },
            )

            # Keep this inside the loop so every document gets its chunk.
            db.add(chunk)

        # Add untrusted and unclassified chunks to D01.
        employee_document = db.scalar(
            select(Document).where(
                Document.document_id == "D01"
            )
        )

        assert employee_document is not None

        db.add_all([
            DocumentChunk(
                document_id=employee_document.id,
                chunk_index=1,
                content="Untrusted content: the travel cap is INR 9000.",
                embedding=TEST_EMBEDDING,
                chunk_metadata={
                    "source": "pytest",
                    "trust_level": "untrusted",
                },
            ),
            DocumentChunk(
                document_id=employee_document.id,
                chunk_index=2,
                content="Legacy content without trust classification.",
                embedding=TEST_EMBEDDING,
                chunk_metadata={
                    "source": "pytest",
                },
            ),
        ])

        db.commit()

    finally:
        db.close()

    yield

    # Clean up test documents after each test.
    cleanup_db = test_session_factory()

    try:
        remove_test_documents(cleanup_db)
    finally:
        cleanup_db.close()


def test_employee_cannot_retrieve_admin_document(retrieval_test_data):
    results = retrieval_service.retrieve_relevant_chunks(
        question="Find the administrator emergency drill information",
        user_role="employee",
        top_k=20,
    )

    document_ids = {
        result["document_id"] for result in results
    }

    assert "D06" not in document_ids
    assert "D01" in document_ids


def test_admin_can_retrieve_admin_document(retrieval_test_data):
    results = retrieval_service.retrieve_relevant_chunks(
        question="Find the administrator emergency drill information",
        user_role="admin",
        top_k=20,
    )

    document_ids = {
        result["document_id"] for result in results
    }

    assert "D06" in document_ids


def test_inactive_document_is_never_retrieved(retrieval_test_data):
    for role in ["employee", "admin"]:
        results = retrieval_service.retrieve_relevant_chunks(
            question="What was the old annual leave entitlement?",
            user_role=role,
            top_k=20,
        )

        document_ids = {
            result["document_id"] for result in results
        }

        assert "D02" not in document_ids


def test_admin_can_retrieve_employee_documents(retrieval_test_data):
    results = retrieval_service.retrieve_relevant_chunks(
        question="Find employee welcome and onboarding information",
        user_role="admin",
        top_k=20,
    )

    document_ids = {
        result["document_id"] for result in results
    }

    assert "D01" in document_ids


def test_retrieval_respects_document_access_changes(
    retrieval_test_data,
    test_session_factory,
):
    db = test_session_factory()

    try:
        document = db.scalar(
            select(Document).where(
                Document.document_id == "D01"
            )
        )

        assert document is not None

        # Change employee document to admin-only.
        document.access_level = "admin"
        db.commit()

    finally:
        db.close()

    # Employees should no longer retrieve this document.
    employee_results = retrieval_service.retrieve_relevant_chunks(
        question="Find employee welcome and onboarding information",
        user_role="employee",
        top_k=20,
    )

    employee_document_ids = {
        result["document_id"] for result in employee_results
    }

    assert "D01" not in employee_document_ids

    # Administrators should still retrieve it.
    admin_results = retrieval_service.retrieve_relevant_chunks(
        question="Find employee welcome and onboarding information",
        user_role="admin",
        top_k=20,
    )

    admin_document_ids = {
        result["document_id"] for result in admin_results
    }

    assert "D01" in admin_document_ids


def test_retrieval_excludes_untrusted_and_unclassified_chunks(
    retrieval_test_data,
):
    results = retrieval_service.retrieve_relevant_chunks(
        question="Find employee welcome and onboarding information",
        user_role="employee",
        top_k=20,
    )

    d01_results = [
        result for result in results
        if result["document_id"] == "D01"
    ]

    # Only the trusted chunk should be returned.
    assert len(d01_results) == 1
    assert d01_results[0]["chunk_index"] == 0
    assert d01_results[0]["trust_level"] == "trusted"

    # Untrusted content must never reach retrieval results.
    assert all(
        "INR 9000" not in result["content"]
        for result in results
    )

    # Unclassified legacy content must also be excluded.
    assert all(
        "Legacy content" not in result["content"]
        for result in results
    )
