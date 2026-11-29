from datetime import datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.audit import AuditLog


def list_audit_logs(
    db: Session,
    user_id: UUID | None = None,
    action: str | None = None,
    trace_id: str | None = None,
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[AuditLog], int]:
    """Return filtered audit logs with pagination and total count."""

    filters = []

    if user_id is not None:
        filters.append(AuditLog.user_id == user_id)

    if action is not None:
        filters.append(AuditLog.action == action)

    if trace_id is not None:
        filters.append(AuditLog.trace_id == trace_id)

    if start_date is not None:
        filters.append(AuditLog.created_at >= start_date)

    if end_date is not None:
        filters.append(AuditLog.created_at <= end_date)

    total = db.scalar(
        select(func.count(AuditLog.id)).where(*filters)
    ) or 0

    audit_logs = db.scalars(
        select(AuditLog)
        .where(*filters)
        .order_by(AuditLog.created_at.desc(), AuditLog.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    return audit_logs, total


def get_audit_log(
    db: Session,
    audit_log_id: UUID,
) -> AuditLog | None:
    """Retrieve one audit log by its UUID."""

    return db.get(AuditLog, audit_log_id)
