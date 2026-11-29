from datetime import datetime, timezone, timedelta
from uuid import UUID

import pytest

from app.core.security import create_access_token
from app.models.audit import AuditLog
from app.models.user import User


@pytest.fixture
def audit_admin(test_session_factory):
    db = test_session_factory()
    try:
        admin = User(
            email="pytest_audit_admin@example.com",
            password_hash="test-only-password-hash",
            role="admin",
            is_active=True,
        )
        db.add(admin)
        db.commit()
        db.refresh(admin)
        yield admin.id
    finally:
        db.close()


@pytest.fixture
def audit_admin_client(client, audit_admin):
    token = create_access_token(subject=str(audit_admin))
    client.headers.update({
        "Authorization": f"Bearer {token}"
    })
    return client


@pytest.fixture
def audit_log_records(test_session_factory, audit_admin):
    db = test_session_factory()
    now = datetime.now(timezone.utc)

    records = [
        AuditLog(
            user_id=audit_admin,
            action="ticket.created",
            trace_id="audit-trace-001",
            details={"ticket_id": "TICKET-001"},
            created_at=now - timedelta(hours=3),
        ),
        AuditLog(
            user_id=audit_admin,
            action="ticket.draft_created",
            trace_id="audit-trace-002",
            details={"draft_id": "DRAFT-001"},
            created_at=now - timedelta(hours=2),
        ),
        AuditLog(
            user_id=audit_admin,
            action="ticket.created",
            trace_id="audit-trace-003",
            details={"ticket_id": "TICKET-002"},
            created_at=now - timedelta(hours=1),
        ),
    ]

    try:
        db.add_all(records)
        db.commit()

        for record in records:
            db.refresh(record)

        yield records
    finally:
        db.close()


def test_employee_cannot_list_audit_logs(client):
    response = client.get("/api/v1/admin/audit-logs")
    assert response.status_code == 403
    assert response.json()["detail"] == "Administrator access required."


def test_admin_can_list_audit_logs(audit_admin_client, audit_log_records):
    response = audit_admin_client.get("/api/v1/admin/audit-logs")
    assert response.status_code == 200

    data = response.json()
    assert data["total"] == 3
    assert len(data["audit_logs"]) == 3
    assert data["limit"] == 50
    assert data["offset"] == 0


def test_admin_can_filter_audit_logs_by_action(
    audit_admin_client,
    audit_log_records,
):
    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={"action": "ticket.created"},
    )
    assert response.status_code == 200

    data = response.json()
    assert data["total"] == 2
    assert all(item["action"] == "ticket.created" for item in data["audit_logs"])


def test_admin_can_filter_audit_logs_by_trace_id(
    audit_admin_client,
    audit_log_records,
):
    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={"trace_id": "audit-trace-002"},
    )
    assert response.status_code == 200

    data = response.json()
    assert data["total"] == 1
    assert data["audit_logs"][0]["trace_id"] == "audit-trace-002"


def test_admin_can_filter_audit_logs_by_user_id(
    audit_admin_client,
    audit_admin,
    audit_log_records,
):
    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={"user_id": str(audit_admin)},
    )
    assert response.status_code == 200
    assert response.json()["total"] == 3


def test_admin_can_filter_audit_logs_by_date_range(
    audit_admin_client,
    audit_log_records,
):
    now = datetime.now(timezone.utc)

    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={
            "start_date": (now - timedelta(hours=2, minutes=30)).isoformat(),
            "end_date": (now - timedelta(minutes=30)).isoformat(),
        },
    )
    assert response.status_code == 200
    assert response.json()["total"] == 2


def test_admin_can_paginate_audit_logs(
    audit_admin_client,
    audit_log_records,
):
    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={"limit": 1, "offset": 1},
    )
    assert response.status_code == 200

    data = response.json()
    assert data["total"] == 3
    assert len(data["audit_logs"]) == 1
    assert data["limit"] == 1
    assert data["offset"] == 1


def test_admin_can_get_audit_log_details(
    audit_admin_client,
    audit_log_records,
):
    record = audit_log_records[0]

    response = audit_admin_client.get(
        f"/api/v1/admin/audit-logs/{record.id}"
    )
    assert response.status_code == 200
    assert response.json()["id"] == str(record.id)
    assert response.json()["action"] == "ticket.created"
    assert response.json()["trace_id"] == "audit-trace-001"


def test_admin_cannot_get_missing_audit_log(audit_admin_client):
    missing_id = UUID("00000000-0000-0000-0000-000000000001")

    response = audit_admin_client.get(
        f"/api/v1/admin/audit-logs/{missing_id}"
    )
    assert response.status_code == 404
    assert response.json()["detail"] == "Audit log not found."


def test_admin_cannot_use_invalid_date_range(
    audit_admin_client,
    audit_log_records,
):
    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={
            "start_date": "2026-11-14T00:00:00+00:00",
            "end_date": "2026-11-13T00:00:00+00:00",
        },
    )
    assert response.status_code == 422


def test_admin_cannot_use_timezone_naive_dates(audit_admin_client):
    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={"start_date": "2026-11-13T00:00:00"},
    )
    assert response.status_code == 422


def test_admin_cannot_use_invalid_pagination(audit_admin_client):
    response = audit_admin_client.get(
        "/api/v1/admin/audit-logs",
        params={"limit": 0},
    )
    assert response.status_code == 422
