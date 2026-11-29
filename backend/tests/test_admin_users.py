from sqlalchemy import select

from app.core.security import create_access_token, verify_password
from app.models.audit import AuditLog
from app.models.user import User


def create_admin_client(client, test_session_factory):
    db = test_session_factory()

    try:
        admin = User(
            email="pytest_admin_creator@example.com",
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


def test_employee_cannot_create_administrator(client):
    response = client.post(
        "/api/v1/admin/users",
        json={
            "email": "pytest_new_admin_employee_test@example.com",
            "password": "StrongPassword123",
        },
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Administrator access required."


def test_admin_can_create_administrator(client, test_session_factory):
    admin_client = create_admin_client(client, test_session_factory)

    email = "pytest_new_admin_success_test@example.com"
    password = "StrongPassword123"

    response = admin_client.post(
        "/api/v1/admin/users",
        json={
            "email": email,
            "password": password,
        },
    )

    assert response.status_code == 201

    data = response.json()
    assert data["email"] == email
    assert data["role"] == "admin"
    assert "password" not in data
    assert "password_hash" not in data

    db = test_session_factory()

    try:
        new_admin = db.scalar(
            select(User).where(User.email == email)
        )

        assert new_admin is not None
        assert new_admin.role == "admin"
        assert new_admin.is_active is True
        assert new_admin.password_hash != password
        assert verify_password(password, new_admin.password_hash)



    finally:
        db.close()


def test_admin_creation_records_audit_log(client, test_session_factory):
    admin_client = create_admin_client(client, test_session_factory)

    email = "pytest_new_admin_audit_test@example.com"

    response = admin_client.post(
        "/api/v1/admin/users",
        json={
            "email": email,
            "password": "StrongPassword123",
        },
    )

    assert response.status_code == 201

    db = test_session_factory()

    try:
        new_admin = db.scalar(
            select(User).where(User.email == email)
        )

        audit_entries = db.scalars(
            select(AuditLog).where(
                AuditLog.action == "admin.created"
            )
        ).all()

        audit_entry = next(
            (
                entry for entry in audit_entries
                if entry.details.get("new_admin_id") == str(new_admin.id)
            ),
            None,
        )

        assert audit_entry is not None
        assert audit_entry.details["new_admin_email"] == email
        assert "password" not in audit_entry.details
        assert "password_hash" not in audit_entry.details
        assert audit_entry.trace_id == response.headers.get("X-Request-ID")

    finally:
        db.close()


def test_admin_cannot_create_duplicate_email(client, test_session_factory):
    admin_client = create_admin_client(client, test_session_factory)

    email = "pytest_duplicate_admin_test@example.com"

    first_response = admin_client.post(
        "/api/v1/admin/users",
        json={
            "email": email,
            "password": "StrongPassword123",
        },
    )

    assert first_response.status_code == 201

    second_response = admin_client.post(
        "/api/v1/admin/users",
        json={
            "email": email,
            "password": "AnotherPassword123",
        },
    )

    assert second_response.status_code == 409
    assert second_response.json()["detail"] == (
        "An account with this email already exists."
    )


def test_admin_creation_rejects_short_password(client, test_session_factory):
    admin_client = create_admin_client(client, test_session_factory)

    response = admin_client.post(
        "/api/v1/admin/users",
        json={
            "email": "pytest_short_password_admin@example.com",
            "password": "short",
        },
    )

    assert response.status_code == 422


def test_admin_creation_does_not_accept_role_from_request(
    client,
    test_session_factory,
):
    admin_client = create_admin_client(client, test_session_factory)

    email = "pytest_forced_admin_role_test@example.com"

    response = admin_client.post(
        "/api/v1/admin/users",
        json={
            "email": email,
            "password": "StrongPassword123",
            "role": "employee",
        },
    )

    assert response.status_code == 201
    assert response.json()["role"] == "admin"
