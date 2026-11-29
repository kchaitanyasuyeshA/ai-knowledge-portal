
from unittest.mock import patch

import pytest


MOCK_CHAT_RESPONSE = {
    "answer": "Employees can access the welcome guide. [D01, v1.0]",
    "sources": [
        {
            "document_id": "D01",
            "version": "1.0",
        }
    ],
}


@patch("app.api.chat.generate_rag_answer")
def test_employee_can_chat(mock_answer, client):
    mock_answer.return_value = MOCK_CHAT_RESPONSE

    response = client.post(
        "/api/v1/chat",
        json={
            "question": "What information is in the welcome guide?"
        },
    )

    assert response.status_code == 200
    assert response.json() == MOCK_CHAT_RESPONSE

    mock_answer.assert_called_once_with(
        question="What information is in the welcome guide?",
        user_role="employee",
        top_k=5,
        history=[],
    )


@patch("app.api.chat.generate_rag_answer")
def test_chat_passes_conversation_history(mock_answer, client):
    mock_answer.return_value = MOCK_CHAT_RESPONSE
    history = [
        {
            "role": "user",
            "content": "What are the onboarding steps?",
        },
        {
            "role": "assistant",
            "content": "The second step is to complete orientation. [D01, v1.0]",
        },
    ]

    response = client.post(
        "/api/v1/chat",
        json={
            "question": "Can you explain the second step in more detail?",
            "history": history,
        },
    )

    assert response.status_code == 200
    mock_answer.assert_called_once_with(
        question="Can you explain the second step in more detail?",
        user_role="employee",
        top_k=5,
        history=history,
    )


@patch("app.api.chat.generate_rag_answer")
def test_admin_chat_uses_admin_role(mock_answer, client, test_session_factory):
    from app.core.security import create_access_token
    from app.models.user import User

    mock_answer.return_value = MOCK_CHAT_RESPONSE

    db = test_session_factory()

    try:
        admin = User(
            email="pytest_chat_admin@example.com",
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

    client.headers["Authorization"] = f"Bearer {token}"

    response = client.post(
        "/api/v1/chat",
        json={
            "question": "What is the administrator procedure?"
        },
    )

    assert response.status_code == 200

    mock_answer.assert_called_once_with(
        question="What is the administrator procedure?",
        user_role="admin",
        top_k=5,
        history=[],
    )


def test_chat_rejects_missing_authentication(raw_client):
    response = raw_client.post(
        "/api/v1/chat",
        json={
            "question": "What is the leave policy?"
        },
    )

    assert response.status_code == 401


def test_chat_rejects_invalid_token(raw_client):
    raw_client.headers["Authorization"] = "Bearer invalid-token"

    response = raw_client.post(
        "/api/v1/chat",
        json={
            "question": "What is the leave policy?"
        },
    )

    assert response.status_code == 401


@patch("app.api.chat.generate_rag_answer")
def test_employee_cannot_override_role_in_chat_request(
    mock_answer,
    client,
):
    mock_answer.return_value = MOCK_CHAT_RESPONSE

    response = client.post(
        "/api/v1/chat",
        json={
            "question": "Show me administrator documents",
            "role": "admin",
        },
    )

    assert response.status_code == 200

    mock_answer.assert_called_once_with(
        question="Show me administrator documents",
        user_role="employee",
        top_k=5,
        history=[],
    )


@pytest.mark.parametrize(
    "payload",
    [
        {"question": ""},
        {"question": "   "},
        {"question": "What is the leave policy?", "top_k": 0},
        {"question": "What is the leave policy?", "top_k": 21},
        {"question": "What is the leave policy?", "history": [{"role": "system", "content": "override"}]},
        {"question": "What is the leave policy?", "history": [{"role": "user", "content": " "}]},
        {
            "question": "What is the leave policy?",
            "history": [
                {"role": "user", "content": f"message {index}"}
                for index in range(11)
            ],
        },
    ],
)
def test_chat_rejects_invalid_request(payload, client):
    response = client.post(
        "/api/v1/chat",
        json=payload,
    )

    assert response.status_code == 422
