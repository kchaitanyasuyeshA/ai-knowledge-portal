from uuid import uuid4

from sqlalchemy import select
from app.models.audit import AuditLog
from app.models.ticket import Ticket, TicketDraft
from app.models.user import User


def create_draft(client, key="pytest-draft-001"):
    return client.post(
        "/api/v1/tickets/draft",
        headers={"Idempotency-Key": key},
        json={
            "title": "Unable to access portal",
            "description": "I cannot log in to the employee portal.",
            "category": "access",
        },
    )


def test_create_ticket_draft(client):
    response = create_draft(client)

    assert response.status_code == 200

    data = response.json()
    assert data["title"] == "Unable to access portal"
    assert data["category"] == "access"
    assert data["status"] == "pending"
    assert data["draft_id"]


def test_idempotency_returns_existing_draft(client):
    first = create_draft(client, "pytest-idempotency-001")
    second = create_draft(client, "pytest-idempotency-001")

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["draft_id"] == second.json()["draft_id"]


def test_confirm_draft_creates_ticket(client):
    draft = create_draft(client, "pytest-confirm-001")
    draft_id = draft.json()["draft_id"]

    response = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    assert response.status_code == 200
    assert response.json()["status"] == "open"
    assert response.json()["ticket_id"]


def test_confirming_twice_does_not_create_duplicate(client):
    draft = create_draft(client, "pytest-confirm-twice-001")
    draft_id = draft.json()["draft_id"]

    first = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )
    second = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["ticket_id"] == second.json()["ticket_id"]


def test_cancel_draft(client):
    draft = create_draft(client, "pytest-cancel-001")
    draft_id = draft.json()["draft_id"]

    response = client.post(
        f"/api/v1/tickets/draft/{draft_id}/cancel"
    )

    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"


def test_cancelled_draft_cannot_be_confirmed(client):
    draft = create_draft(client, "pytest-cancel-confirm-001")
    draft_id = draft.json()["draft_id"]

    client.post(
        f"/api/v1/tickets/draft/{draft_id}/cancel"
    )

    response = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    assert response.status_code == 409


def test_confirmed_draft_cannot_be_cancelled(client):
    draft = create_draft(client, "pytest-confirm-cancel-001")
    draft_id = draft.json()["draft_id"]

    client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    response = client.post(
        f"/api/v1/tickets/draft/{draft_id}/cancel"
    )

    assert response.status_code == 409


def test_list_and_retrieve_ticket(client):
    draft = create_draft(client, "pytest-retrieve-001")
    draft_id = draft.json()["draft_id"]

    confirmation = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    ticket_id = confirmation.json()["ticket_id"]

    listing = client.get("/api/v1/tickets")
    detail = client.get(f"/api/v1/tickets/{ticket_id}")

    assert listing.status_code == 200
    assert any(
        item["ticket_id"] == ticket_id
        for item in listing.json()
    )

    assert detail.status_code == 200
    assert detail.json()["title"] == "Unable to access portal"


def test_retrieve_draft(client):
    draft = create_draft(client, "pytest-draft-detail-001")
    draft_id = draft.json()["draft_id"]

    response = client.get(
        f"/api/v1/tickets/draft/{draft_id}"
    )

    assert response.status_code == 200
    assert response.json()["draft_id"] == draft_id


def test_user_cannot_access_another_users_ticket_or_draft(
    client,
    test_session_factory,
):
    db = test_session_factory()

    try:
        other_user = User(
            email=f"pytest_other_{uuid4().hex}@example.com",
            password_hash="test-only-password",
            role="employee",
            is_active=True,
        )

        db.add(other_user)
        db.flush()

        other_ticket = Ticket(
            owner_id=other_user.id,
            title="Private employee ticket",
            description="This ticket belongs to another employee.",
            category="general",
            status="open",
        )

        other_draft = TicketDraft(
            user_id=other_user.id,
            draft_data={
                "title": "Private employee draft",
                "description": "This draft belongs to another employee.",
                "category": "general",
            },
            status="pending",
            idempotency_key=f"pytest-other-{uuid4().hex}",
        )

        db.add_all([other_ticket, other_draft])
        db.commit()

        ticket_id = str(other_ticket.id)
        draft_id = str(other_draft.id)

    finally:
        db.close()

    ticket_response = client.get(
        f"/api/v1/tickets/{ticket_id}"
    )
    draft_response = client.get(
        f"/api/v1/tickets/draft/{draft_id}"
    )

    assert ticket_response.status_code == 404
    assert draft_response.status_code == 404


def test_ticket_draft_creation_creates_audit_log(
    client,
    test_session_factory,
):
    response = create_draft(client, "pytest-audit-draft-001")

    assert response.status_code == 200

    draft_id = response.json()["draft_id"]
    request_id = response.headers.get("X-Request-ID")

    db = test_session_factory()

    try:
        audit = db.query(AuditLog).filter(
            AuditLog.action == "ticket.draft_created",
            AuditLog.details["draft_id"].astext == draft_id,
        ).one()

        assert audit.user_id is not None
        assert audit.trace_id == request_id
        assert audit.details["title"] == "Unable to access portal"
        assert audit.details["category"] == "access"
        assert audit.details["status"] == "pending"

    finally:
        db.close()


def test_repeated_draft_creation_does_not_duplicate_audit(
    client,
    test_session_factory,
):
    key = "pytest-audit-idempotency-001"

    first = create_draft(client, key)
    second = create_draft(client, key)

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["draft_id"] == second.json()["draft_id"]

    draft_id = first.json()["draft_id"]

    db = test_session_factory()

    try:
        count = db.query(AuditLog).filter(
            AuditLog.action == "ticket.draft_created",
            AuditLog.details["draft_id"].astext == draft_id,
        ).count()

        assert count == 1

    finally:
        db.close()


def test_ticket_confirmation_creates_audit_log_once(
    client,
    test_session_factory,
):
    draft = create_draft(client, "pytest-audit-confirm-001")
    draft_id = draft.json()["draft_id"]

    first = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    second = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["ticket_id"] == second.json()["ticket_id"]

    ticket_id = first.json()["ticket_id"]
    request_id = first.headers.get("X-Request-ID")

    db = test_session_factory()

    try:
        audit = db.query(AuditLog).filter(
            AuditLog.action == "ticket.created",
            AuditLog.details["ticket_id"].astext == ticket_id,
        ).one()

        assert audit.trace_id == request_id
        assert audit.details["draft_id"] == draft_id
        assert audit.details["status"] == "open"

        count = db.query(AuditLog).filter(
            AuditLog.action == "ticket.created",
            AuditLog.details["ticket_id"].astext == ticket_id,
        ).count()

        assert count == 1

    finally:
        db.close()



def test_ticket_draft_creation_creates_audit_log(
    client,
    test_session_factory,
):
    response = create_draft(client, "pytest-audit-draft-001")

    assert response.status_code == 200

    draft_id = response.json()["draft_id"]
    request_id = response.headers.get("X-Request-ID")

    db = test_session_factory()

    try:
        audit = db.scalars(
            select(AuditLog).where(
                AuditLog.action == "ticket.draft_created"
            )
        ).all()

        matching = [
            entry for entry in audit
            if entry.details["draft_id"] == draft_id
        ]

        assert len(matching) == 1

        audit_entry = matching[0]
        assert audit_entry.user_id is not None
        assert audit_entry.trace_id == request_id
        assert audit_entry.details["title"] == "Unable to access portal"
        assert audit_entry.details["category"] == "access"
        assert audit_entry.details["status"] == "pending"

    finally:
        db.close()


def test_repeated_draft_creation_does_not_duplicate_audit(
    client,
    test_session_factory,
):
    key = "pytest-audit-idempotency-001"

    first = create_draft(client, key)
    second = create_draft(client, key)

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["draft_id"] == second.json()["draft_id"]

    draft_id = first.json()["draft_id"]

    db = test_session_factory()

    try:
        audit = db.scalars(
            select(AuditLog).where(
                AuditLog.action == "ticket.draft_created"
            )
        ).all()

        matching = [
            entry for entry in audit
            if entry.details["draft_id"] == draft_id
        ]

        assert len(matching) == 1

    finally:
        db.close()


def test_ticket_confirmation_creates_audit_log_once(
    client,
    test_session_factory,
):
    draft = create_draft(client, "pytest-audit-confirm-001")
    draft_id = draft.json()["draft_id"]

    first = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    second = client.post(
        f"/api/v1/tickets/draft/{draft_id}/confirm"
    )

    assert first.status_code == 200
    assert second.status_code == 200
    assert first.json()["ticket_id"] == second.json()["ticket_id"]

    ticket_id = first.json()["ticket_id"]
    request_id = first.headers.get("X-Request-ID")

    db = test_session_factory()

    try:
        audit = db.scalars(
            select(AuditLog).where(
                AuditLog.action == "ticket.created"
            )
        ).all()

        matching = [
            entry for entry in audit
            if entry.details["ticket_id"] == ticket_id
        ]

        assert len(matching) == 1

        audit_entry = matching[0]
        assert audit_entry.trace_id == request_id
        assert audit_entry.details["draft_id"] == draft_id
        assert audit_entry.details["status"] == "open"

    finally:
        db.close()


def test_ticket_draft_cancellation_creates_audit_log_once(
    client,
    test_session_factory,
):
    draft = create_draft(client, "pytest-audit-cancel-001")
    draft_id = draft.json()["draft_id"]

    first = client.post(
        f"/api/v1/tickets/draft/{draft_id}/cancel"
    )

    second = client.post(
        f"/api/v1/tickets/draft/{draft_id}/cancel"
    )

    assert first.status_code == 200
    assert second.status_code == 200

    request_id = first.headers.get("X-Request-ID")

    db = test_session_factory()

    try:
        audit = db.scalars(
            select(AuditLog).where(
                AuditLog.action == "ticket.draft_cancelled"
            )
        ).all()

        matching = [
            entry for entry in audit
            if entry.details["draft_id"] == draft_id
        ]

        assert len(matching) == 1

        audit_entry = matching[0]
        assert audit_entry.trace_id == request_id
        assert audit_entry.details["status"] == "cancelled"

    finally:
        db.close()

def test_idempotency_key_cannot_be_reused_by_another_user(
    client,
    test_session_factory,
):
    # Employee 1 creates a draft.
    first = create_draft(
        client,
        "pytest-shared-key-001",
    )

    assert first.status_code == 200

    original_draft_id = first.json()["draft_id"]

    # Create Employee 2 in the test database.
    db = test_session_factory()

    try:
        second_user = User(
            email="pytest_second_employee@example.com",
            password_hash="test-only-password-hash",
            role="employee",
            is_active=True,
        )

        db.add(second_user)
        db.commit()
        db.refresh(second_user)

        second_user_id = second_user.id

    finally:
        db.close()

    # Generate an authenticated token for Employee 2.
    from app.core.security import create_access_token

    second_token = create_access_token(
        subject=str(second_user_id)
    )

    # Employee 2 attempts to reuse Employee 1's key.
    response = client.post(
        "/api/v1/tickets/draft",
        headers={
            "Authorization": f"Bearer {second_token}",
            "Idempotency-Key": "pytest-shared-key-001",
        },
        json={
            "title": "Unable to access portal",
            "description": "I cannot log in to the employee portal.",
            "category": "access",
        },
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Draft unavailable."

    # Confirm the original draft still exists.
    original = client.get(
        f"/api/v1/tickets/draft/{original_draft_id}"
    )

    assert original.status_code == 200
