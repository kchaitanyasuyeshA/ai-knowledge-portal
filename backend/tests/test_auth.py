from datetime import timedelta

from app.core.security import create_access_token
from app.core.config import settings
import jwt


def test_register_employee(raw_client):
    response = raw_client.post(
        "/api/v1/auth/register",
        json={
            "email": "pytest_new_employee@example.com",
            "password": "StrongPassword123",
        },
    )

    assert response.status_code == 201

    data = response.json()

    assert data["email"] == "pytest_new_employee@example.com"
    assert data["role"] == "employee"
    assert "password_hash" not in data


def test_duplicate_registration_returns_409(raw_client):
    payload = {
        "email": "pytest_duplicate@example.com",
        "password": "StrongPassword123",
    }

    first_response = raw_client.post(
        "/api/v1/auth/register",
        json=payload,
    )

    second_response = raw_client.post(
        "/api/v1/auth/register",
        json=payload,
    )

    assert first_response.status_code == 201
    assert second_response.status_code == 409


def test_short_password_returns_422(raw_client):
    response = raw_client.post(
        "/api/v1/auth/register",
        json={
            "email": "short_password@example.com",
            "password": "123",
        },
    )

    assert response.status_code == 422


def test_login_with_correct_credentials(raw_client):
    registration = raw_client.post(
        "/api/v1/auth/register",
        json={
            "email": "pytest_login_test@example.com",
            "password": "StrongPassword123",
        },
    )

    assert registration.status_code == 201

    response = raw_client.post(
        "/api/v1/auth/login",
        json={
            "email": "pytest_login_test@example.com",
            "password": "StrongPassword123",
        },
    )

    assert response.status_code == 200

    data = response.json()

    assert data["access_token"]
    assert data["token_type"] == "bearer"
    assert data["expires_in"] == 1800
    assert data["user"]["role"] == "employee"


def test_login_with_wrong_password_returns_401(raw_client):
    raw_client.post(
        "/api/v1/auth/register",
        json={
            "email": "pytest_wrong_password@example.com",
            "password": "StrongPassword123",
        },
    )

    response = raw_client.post(
        "/api/v1/auth/login",
        json={
            "email": "pytest_wrong_password@example.com",
            "password": "IncorrectPassword123",
        },
    )

    assert response.status_code == 401


def test_protected_ticket_endpoint_requires_authentication(raw_client):
    response = raw_client.get("/api/v1/tickets")

    assert response.status_code == 401

def test_malformed_token_returns_401(raw_client):
    response = raw_client.get(
        "/api/v1/tickets",
        headers={
            "Authorization": "Bearer invalid.token.value"
        },
    )

    assert response.status_code == 401


def test_expired_token_returns_401(raw_client):
    token = create_access_token(
        subject="00000000-0000-0000-0000-000000000001",
        expires_delta=timedelta(seconds=-1),
    )

    response = raw_client.get(
        "/api/v1/tickets",
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert response.status_code == 401


def test_invalid_signature_returns_401(raw_client):
    token = jwt.encode(
        {
            "sub": "00000000-0000-0000-0000-000000000001",
            "iat": 2000000000,
            "exp": 2100000000,
        },
        "incorrect-test-secret-for-jwt-test-only-32-bytes",
        algorithm=settings.JWT_ALGORITHM,
    )

    response = raw_client.get(
        "/api/v1/tickets",
        headers={
            "Authorization": f"Bearer {token}"
        },
    )

    assert response.status_code == 401