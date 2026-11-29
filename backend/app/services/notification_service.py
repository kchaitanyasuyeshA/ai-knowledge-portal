
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.notification import Notification


def create_notification(
    db: Session,
    employee_id: UUID,
    notification_type: str,
    title: str,
    message: str,
    reference_type: str | None = None,
    reference_id: str | None = None,
) -> Notification:
    """
    Add a notification to the current transaction.

    This function deliberately does not commit. The caller controls
    the transaction so the notification can be committed together
    with the event that generated it.
    """

    notification = Notification(
        employee_id=employee_id,
        notification_type=notification_type,
        title=title,
        message=message,
        reference_type=reference_type,
        reference_id=reference_id,
    )

    db.add(notification)

    return notification


def get_notifications(
    db: Session,
    employee_id: UUID,
    limit: int = 30,
    offset: int = 0,
):
    base_query = select(Notification).where(
        Notification.employee_id == employee_id
    )

    total = db.scalar(
        select(func.count()).select_from(
            base_query.subquery()
        )
    ) or 0

    unread_count = get_unread_count(db, employee_id)

    notifications = db.scalars(
        base_query
        .order_by(
            Notification.created_at.desc(),
            Notification.id.desc(),
        )
        .limit(limit)
        .offset(offset)
    ).all()

    return {
        "notifications": notifications,
        "total": total,
        "unread_count": unread_count,
    }


def get_unread_count(
    db: Session,
    employee_id: UUID,
) -> int:
    return db.scalar(
        select(func.count(Notification.id)).where(
            Notification.employee_id == employee_id,
            Notification.is_read.is_(False),
        )
    ) or 0


def mark_notification_read(
    db: Session,
    employee_id: UUID,
    notification_id: UUID,
) -> bool:
    notification = db.scalar(
        select(Notification).where(
            Notification.id == notification_id,
            Notification.employee_id == employee_id,
        )
    )

    if notification is None:
        return False

    if not notification.is_read:
        notification.is_read = True
        db.commit()

    return True


def mark_all_notifications_read(
    db: Session,
    employee_id: UUID,
) -> int:
    notifications = db.scalars(
        select(Notification).where(
            Notification.employee_id == employee_id,
            Notification.is_read.is_(False),
        )
    ).all()

    for notification in notifications:
        notification.is_read = True

    if notifications:
        db.commit()

    return len(notifications)
