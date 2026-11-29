from uuid import uuid4

import pytest

from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.employee_document import EmployeeDocument
from app.models.user import User


@pytest.fixture
def employee_document(test_session_factory):
    """Create a test employee and an uploaded document."""
    db = test_session_factory()

    owner = User(
        email="pytest_doc_owner@example.com",
        password_hash="test-only-password-hash",
        role="employee",
        is_active=True,
    )

    try:
        db.add(owner)
        db.commit()
        db.refresh(owner)

        document = EmployeeDocument(
            owner_user_id=owner.id,
            original_filename="sample.txt",
            storage_key="test-admin-document.txt",
            content_type="text/plain",
            file_size=32,
            status="ready",
            summary="This is a test document summary.",
        )

        db.add(document)
        db.commit()
        db.refresh(document)

        document_id = document.id

        yield document_id

    finally:
        db.rollback()

        existing_document = db.query(EmployeeDocument).filter(
            EmployeeDocument.storage_key == "test-admin-document.txt"
        ).first()

        if existing_document is not None:
            db.delete(existing_document)
            db.commit()

        existing_owner = db.query(User).filter(
            User.email == "pytest_doc_owner@example.com"
        ).first()

        if existing_owner is not None:
            db.delete(existing_owner)
            db.commit()

        db.close()


@pytest.fixture
def admin_employee_document_client(client, test_session_factory):
    """Authenticate the client as an administrator."""
    db = test_session_factory()

    try:
        admin = User(
            email="pytest_doc_admin@example.com",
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


def get_admin_audit_entries(
    test_session_factory,
    action,
):
    db = test_session_factory()

    try:
        admin = db.query(User).filter(
            User.email == "pytest_doc_admin@example.com"
        ).one()

        return db.query(AuditLog).filter(
            AuditLog.user_id == admin.id,
            AuditLog.action == action,
        ).all()

    finally:
        db.close()


def test_employee_cannot_access_admin_employee_documents(
    client,
    employee_document,
):
    document_id = employee_document

    paths = [
        "/api/v1/admin/employee-documents",
        f"/api/v1/admin/employee-documents/{document_id}",
        f"/api/v1/admin/employee-documents/{document_id}/content",
        f"/api/v1/admin/employee-documents/{document_id}/download",
    ]

    for path in paths:
        response = client.get(path)

        assert response.status_code == 403, (
            f"Expected 403 for {path}, got {response.status_code}"
        )


def test_admin_can_list_employee_documents(
    admin_employee_document_client,
    employee_document,
    test_session_factory,
):
    response = admin_employee_document_client.get(
        "/api/v1/admin/employee-documents"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["total"] >= 1
    assert data["limit"] == 50
    assert data["offset"] == 0

    matching_document = next(
        item for item in data["documents"]
        if item["id"] == str(employee_document)
    )

    assert matching_document["original_filename"] == "sample.txt"
    assert matching_document["owner_email"] == "pytest_doc_owner@example.com"

    request_id = response.headers.get("X-Request-ID")
    assert request_id is not None

    audit_entries = get_admin_audit_entries(
        test_session_factory,
        "employee_document.admin_listed",
    )

    assert any(
        entry.trace_id == request_id
        for entry in audit_entries
    )


def test_admin_can_view_employee_document_details(
    admin_employee_document_client,
    employee_document,
    test_session_factory,
):
    response = admin_employee_document_client.get(
        f"/api/v1/admin/employee-documents/{employee_document}"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["id"] == str(employee_document)
    assert data["original_filename"] == "sample.txt"
    assert data["owner_email"] == "pytest_doc_owner@example.com"
    assert data["status"] == "ready"
    assert data["summary"] == "This is a test document summary."

    request_id = response.headers.get("X-Request-ID")
    assert request_id is not None

    audit_entries = get_admin_audit_entries(
        test_session_factory,
        "employee_document.admin_viewed_details",
    )

    assert any(
        entry.trace_id == request_id
        and entry.details["employee_document_id"] == str(employee_document)
        for entry in audit_entries
    )


def test_admin_can_read_employee_document_content(
    admin_employee_document_client,
    employee_document,
    test_session_factory,
    monkeypatch,
    tmp_path,
):
    from app.api import admin_employee_documents

    file_path = tmp_path / "sample.txt"
    expected_content = (
        "KnowledgeHub employee document test content."
    )

    file_path.write_text(expected_content, encoding="utf-8")

    monkeypatch.setattr(
        admin_employee_documents,
        "get_stored_file_path",
        lambda storage_key: file_path,
    )

    response = admin_employee_document_client.get(
        f"/api/v1/admin/employee-documents/{employee_document}/content"
    )

    assert response.status_code == 200

    data = response.json()

    assert data["document_id"] == str(employee_document)
    assert data["original_filename"] == "sample.txt"
    assert data["content"] == expected_content

    request_id = response.headers.get("X-Request-ID")
    assert request_id is not None

    audit_entries = get_admin_audit_entries(
        test_session_factory,
        "employee_document.admin_read_content",
    )

    assert any(
        entry.trace_id == request_id
        and entry.details["employee_document_id"] == str(employee_document)
        for entry in audit_entries
    )


def test_admin_can_download_employee_original_document(
    admin_employee_document_client,
    employee_document,
    test_session_factory,
    monkeypatch,
    tmp_path,
):
    from app.api import admin_employee_documents

    file_path = tmp_path / "sample.txt"
    expected_content = "Original employee uploaded document."

    file_path.write_text(expected_content, encoding="utf-8")

    monkeypatch.setattr(
        admin_employee_documents,
        "get_stored_file_path",
        lambda storage_key: file_path,
    )

    response = admin_employee_document_client.get(
        f"/api/v1/admin/employee-documents/{employee_document}/download"
    )

    assert response.status_code == 200
    assert response.content.decode("utf-8") == expected_content
    assert "attachment" in response.headers.get(
        "content-disposition", ""
    )

    request_id = response.headers.get("X-Request-ID")
    assert request_id is not None

    audit_entries = get_admin_audit_entries(
        test_session_factory,
        "employee_document.admin_downloaded",
    )

    assert any(
        entry.trace_id == request_id
        and entry.details["employee_document_id"] == str(employee_document)
        for entry in audit_entries
    )


def test_admin_cannot_access_missing_employee_document(
    admin_employee_document_client,
):
    missing_id = uuid4()

    response = admin_employee_document_client.get(
        f"/api/v1/admin/employee-documents/{missing_id}"
    )

    assert response.status_code == 404
