
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User

from app.schemas.notification import (
    NotificationListResponse,
    NotificationUnreadCountResponse,
    NotificationReadResponse,
)

from app.services.notification_service import (
    get_notifications,
    get_unread_count,
    mark_notification_read,
    mark_all_notifications_read,
)


router = APIRouter(
    prefix="/api/v1/notifications",
    tags=["Notifications"],
)


def require_employee(
    current_user: User = Depends(get_current_user),
) -> User:
    if current_user.role != "employee":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Employee access required.",
        )

    return current_user


@router.get(
    "",
    response_model=NotificationListResponse,
)
def list_my_notifications(
    limit: int = Query(default=30, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_employee),
):
    return get_notifications(
        db=db,
        employee_id=current_user.id,
        limit=limit,
        offset=offset,
    )


@router.get(
    "/unread-count",
    response_model=NotificationUnreadCountResponse,
)
def get_my_unread_count(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_employee),
):
    return {
        "unread_count": get_unread_count(
            db=db,
            employee_id=current_user.id,
        )
    }


@router.patch(
    "/read-all",
    response_model=NotificationReadResponse,
)
def mark_all_as_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_employee),
):
    updated_count = mark_all_notifications_read(
        db=db,
        employee_id=current_user.id,
    )

    return {
        "message": "Notifications marked as read.",
        "notification_id": None,
        "unread_count": get_unread_count(
            db=db,
            employee_id=current_user.id,
        ),
    }


@router.patch(
    "/{notification_id}/read",
    response_model=NotificationReadResponse,
)
def mark_one_as_read(
    notification_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_employee),
):
    updated = mark_notification_read(
        db=db,
        employee_id=current_user.id,
        notification_id=notification_id,
    )

    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )

    return {
        "message": "Notification marked as read.",
        "notification_id": notification_id,
        "unread_count": get_unread_count(
            db=db,
            employee_id=current_user.id,
        ),
    }
