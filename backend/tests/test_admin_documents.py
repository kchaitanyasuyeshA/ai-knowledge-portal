import pytest

from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.knowledge import Document
from app.models.user import User


@pytest.fixture
def admin_client(client, test_session_factory):
    """Use an administrator JWT for API requests."""
    db = test_session_factory()

    try:
        admin = User(
            email="pytest_admin@example.com",
            password_hash="test-only-password-hash",
            role="admin",
            is_active=True,
        )

        db.add(admin)
        db.commit()
        db.refresh(admin)

        token = create_access_token(subject=str(admin.id))

    finally:
        db.close()

    client.headers.update({
        "Authorization": f"Bearer {token}"
    })

    return client


@pytest.fixture
def test_document(test_session_factory):
    """Create and clean up a document in the test database."""
    db = test_session_factory()

    document = Document(
        document_id="TEST-DOC-01",
        title="Test Knowledge Document",
        version="1.0",
        access_level="employee",
        active=True,
        file_name="test_document.txt",
    )

    try:
        db.add(document)
        db.commit()
        db.refresh(document)

        yield document.document_id

    finally:
        db.rollback()

        existing = db.query(Document).filter(
            Document.document_id == "TEST-DOC-01"
        ).first()

        if existing is not None:
            db.delete(existing)
            db.commit()

        db.close()


def test_employee_cannot_list_admin_documents(client):
    response = client.get("/api/v1/admin/documents")

    assert response.status_code == 403
    assert response.json()["detail"] == "Administrator access required."


def test_admin_can_list_documents(admin_client, test_document):
    response = admin_client.get("/api/v1/admin/documents")

    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert response.json()["documents"][0]["document_id"] == test_document


def test_admin_can_get_document_details(admin_client, test_document):
    response = admin_client.get(
        f"/api/v1/admin/documents/{test_document}"
    )

    assert response.status_code == 200
    assert response.json()["document_id"] == test_document
    assert response.json()["title"] == "Test Knowledge Document"


def test_admin_can_update_document_and_create_audit_log(
    admin_client,
    test_document,
    test_session_factory,
):
    response = admin_client.patch(
        f"/api/v1/admin/documents/{test_document}",
        json={
            "active": False,
            "access_level": "admin",
        },
    )

    assert response.status_code == 200
    assert response.json()["active"] is False
    assert response.json()["access_level"] == "admin"
    request_id = response.headers.get("X-Request-ID")

    assert request_id is not None

    db = test_session_factory()

    try:
        admin = db.query(User).filter(
            User.email == "pytest_admin@example.com"
        ).one()

        audit_entry = db.query(AuditLog).filter(
            AuditLog.user_id == admin.id,
            AuditLog.action == "document.updated",
        ).one()

        assert audit_entry.details["document_id"] == test_document
        assert audit_entry.trace_id == request_id

        assert audit_entry.details["changes"]["active"] == {
            "old": True,
            "new": False,
        }

        assert audit_entry.details["changes"]["access_level"] == {
            "old": "employee",
            "new": "admin",
        }

    finally:
        db.close()


def test_admin_cannot_get_missing_document(admin_client):
    response = admin_client.get(
        "/api/v1/admin/documents/UNKNOWN-DOC"
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Document not found."


def test_admin_cannot_submit_empty_update(admin_client, test_document):
    response = admin_client.patch(
        f"/api/v1/admin/documents/{test_document}",
        json={},
    )

    assert response.status_code == 422


def test_admin_cannot_set_invalid_access_level(
    admin_client,
    test_document,
):
    response = admin_client.patch(
        f"/api/v1/admin/documents/{test_document}",
        json={"access_level": "public"},
    )

    assert response.status_code == 422


def test_no_op_update_does_not_create_audit_log(
    admin_client,
    test_document,
    test_session_factory,
):
    response = admin_client.patch(
        f"/api/v1/admin/documents/{test_document}",
        json={"active": True},
    )

    assert response.status_code == 200
    request_id = response.headers.get("X-Request-ID")

    assert request_id is not None
    assert response.json()["active"] is True

    db = test_session_factory()

    try:
        admin = db.query(User).filter(
            User.email == "pytest_admin@example.com"
        ).one()

        audit_count = db.query(AuditLog).filter(
            AuditLog.user_id == admin.id,
            AuditLog.action == "document.updated",
        ).count()

        assert audit_count == 0

    finally:
        db.close()
