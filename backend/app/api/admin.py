
from datetime import datetime
from uuid import UUID
from app.services.notification_service import create_notification

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import get_password_hash
from app.core.dependencies import require_admin
from app.core.request_context import get_request_id

from app.models.user import User
from app.models.audit import AuditLog
from app.models.ticket import Ticket, TicketUpdate

from app.schemas.admin import AdminCreateRequest
from app.schemas.auth import UserResponse
from app.schemas.audit import AuditLogListResponse, AuditLogResponse
from app.schemas.document import (
    DocumentListResponse,
    DocumentResponse,
    DocumentUpdateRequest,
)
from app.schemas.ticket import (
    AdminTicketListResponse,
    AdminTicketDetailResponse,
    TicketStatusUpdateRequest,
    TicketHistoryItem,
)

from app.services.audit_service import (
    get_audit_log,
    list_audit_logs,
)
from app.services.document_service import (
    get_document,
    list_documents,
    update_document,
     delete_document as delete_knowledge_document,
)


router = APIRouter(
    prefix="/api/v1/admin",
    tags=["Admin"],
)


# --------------------------------------------------
# DOCUMENT ENDPOINTS
# --------------------------------------------------

@router.get(
    "/documents",
    response_model=DocumentListResponse,
)
def get_all_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    documents = list_documents(db)

    return {
        "documents": documents,
        "total": len(documents),
    }


@router.get(
    "/documents/{document_id}",
    response_model=DocumentResponse,
)
def get_document_details(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    document = get_document(db, document_id)

    if document is None  or document.document_type != "knowledge":
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    return document


@router.patch(
    "/documents/{document_id}",
    response_model=DocumentResponse,
)
def update_document_details(
    document_id: str,
    request: DocumentUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    try:
        document = update_document(
            db=db,
            document_id=document_id,
            user_id=current_user.id,
            updates=request.model_dump(exclude_unset=True),
            trace_id=get_request_id(),
        )

        if document is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document not found.",
            )

        return document

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

@router.delete(
    "/documents/{document_id}",
)
def delete_document_details(
    document_id: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    try:
        deleted_document = delete_knowledge_document(
            db=db,
            document_id=document_id,
            user_id=current_user.id,
            trace_id=get_request_id(),
        )

        if deleted_document is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document not found.",
            )

        return {
            "message": "Knowledge Document deleted successfully.",
            **deleted_document,
        }

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

# --------------------------------------------------
# ADMIN TICKET HELPERS
# --------------------------------------------------

def _get_ticket_or_404(
    db: Session,
    ticket_id: UUID,
):
    ticket = db.scalar(
        select(Ticket).where(Ticket.id == ticket_id)
    )

    if ticket is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    return ticket


def _get_ticket_history(
    db: Session,
    ticket_id: UUID,
):
    history_rows = db.execute(
        select(
            TicketUpdate,
            User.email,
        )
        .join(
            User,
            User.id == TicketUpdate.admin_id,
        )
        .where(
            TicketUpdate.ticket_id == ticket_id
        )
        .order_by(
            TicketUpdate.created_at.asc(),
            TicketUpdate.id.asc(),
        )
    ).all()

    return [
        TicketHistoryItem(
            id=update.id,
            previous_status=update.previous_status,
            new_status=update.new_status,
            message=update.message,
            admin_email=admin_email,
            created_at=update.created_at,
        )
        for update, admin_email in history_rows
    ]


def _get_admin_ticket_detail(
    db: Session,
    ticket_id: UUID,
):
    result = db.execute(
        select(
            Ticket,
            User.email,
        )
        .join(
            User,
            User.id == Ticket.owner_id,
        )
        .where(
            Ticket.id == ticket_id
        )
    ).first()

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Ticket not found.",
        )

    ticket, employee_email = result

    return AdminTicketDetailResponse(
        ticket_id=ticket.id,
        owner_id=ticket.owner_id,
        employee_email=employee_email,
        title=ticket.title,
        description=ticket.description,
        category=ticket.category,
        status=ticket.status,
        created_at=ticket.created_at,
        updates=_get_ticket_history(
            db=db,
            ticket_id=ticket.id,
        ),
    )


def _record_ticket_status_update(
    db: Session,
    ticket: Ticket,
    admin: User,
    new_status: str,
    message: str | None,
    action: str,
):
    previous_status = ticket.status

    if previous_status == new_status:
        return False

    ticket.status = new_status

    update = TicketUpdate(
        ticket_id=ticket.id,
        admin_id=admin.id,
        previous_status=previous_status,
        new_status=new_status,
        message=message,
    )

    audit_entry = AuditLog(
        user_id=admin.id,
        action=action,
        trace_id=get_request_id(),
        details={
            "ticket_id": str(ticket.id),
            "employee_id": str(ticket.owner_id),
            "previous_status": previous_status,
            "new_status": new_status,
            "message": message,
        },
    )

    db.add(update)
    db.add(audit_entry)

    # Notify the employee who owns this ticket.
    create_notification(
        db=db,
        employee_id=ticket.owner_id,
        notification_type="ticket",
        title="Ticket status updated",
        message=(
            f'Your ticket "{ticket.title}" status changed '
            f"from {previous_status} to {new_status}."
        ),
        reference_type="ticket",
        reference_id=str(ticket.id),
    )

    return True


# --------------------------------------------------
# ADMIN TICKET ENDPOINTS
# --------------------------------------------------

@router.get(
    "/tickets",
    response_model=AdminTicketListResponse,
)
def get_all_tickets(
    ticket_status: str | None = Query(
        default=None,
        alias="status",
        min_length=1,
        max_length=30,
    ),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    query = (
        select(
            Ticket,
            User.email,
        )
        .join(
            User,
            User.id == Ticket.owner_id,
        )
    )

    count_query = select(
        func.count()
    ).select_from(Ticket)

    if ticket_status is not None:
        query = query.where(
            Ticket.status == ticket_status
        )
        count_query = count_query.where(
            Ticket.status == ticket_status
        )

    total = db.scalar(count_query) or 0

    rows = db.execute(
        query
        .order_by(Ticket.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    tickets = [
        {
            "ticket_id": ticket.id,
            "owner_id": ticket.owner_id,
            "employee_email": employee_email,
            "title": ticket.title,
            "category": ticket.category,
            "status": ticket.status,
            "created_at": ticket.created_at,
        }
        for ticket, employee_email in rows
    ]

    return {
        "tickets": tickets,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get(
    "/tickets/{ticket_id}",
    response_model=AdminTicketDetailResponse,
)
def get_admin_ticket_details(
    ticket_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _get_admin_ticket_detail(
        db=db,
        ticket_id=ticket_id,
    )


@router.post(
    "/tickets/{ticket_id}/acknowledge",
    response_model=AdminTicketDetailResponse,
)
def acknowledge_ticket(
    ticket_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    ticket = _get_ticket_or_404(
        db=db,
        ticket_id=ticket_id,
    )

    # A repeated acknowledgement is treated as successful
    # without creating duplicate history or audit records.
    if ticket.status == "acknowledged":
        return _get_admin_ticket_detail(
            db=db,
            ticket_id=ticket.id,
        )

    if ticket.status != "open":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Only tickets with open status can be acknowledged. "
                f"Current status: {ticket.status}"
            ),
        )

    try:
        _record_ticket_status_update(
            db=db,
            ticket=ticket,
            admin=current_user,
            new_status="acknowledged",
            message="Ticket acknowledged by the admin.",
            action="ticket.acknowledged",
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return _get_admin_ticket_detail(
        db=db,
        ticket_id=ticket.id,
    )


@router.patch(
    "/tickets/{ticket_id}/status",
    response_model=AdminTicketDetailResponse,
)
def update_ticket_status(
    ticket_id: UUID,
    request: TicketStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    ticket = _get_ticket_or_404(
        db=db,
        ticket_id=ticket_id,
    )

    if ticket.status == request.status:
        return _get_admin_ticket_detail(
            db=db,
            ticket_id=ticket.id,
        )

    try:
        _record_ticket_status_update(
            db=db,
            ticket=ticket,
            admin=current_user,
            new_status=request.status,
            message=request.message,
            action="ticket.status_updated",
        )

        db.commit()

    except Exception:
        db.rollback()
        raise

    return _get_admin_ticket_detail(
        db=db,
        ticket_id=ticket.id,
    )


# --------------------------------------------------
# AUDIT LOG ENDPOINTS
# --------------------------------------------------

@router.get(
    "/audit-logs",
    response_model=AuditLogListResponse,
)
def get_all_audit_logs(
    user_id: UUID | None = None,
    action: str | None = Query(
        default=None,
        min_length=1,
        max_length=100,
    ),
    trace_id: str | None = Query(
        default=None,
        min_length=1,
        max_length=100,
    ),
    start_date: datetime | None = None,
    end_date: datetime | None = None,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    # Require timezone-aware dates because created_at is timezone-aware.
    for field_name, date_value in (
        ("start_date", start_date),
        ("end_date", end_date),
    ):
        if date_value is not None and (
            date_value.tzinfo is None
            or date_value.utcoffset() is None
        ):
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"{field_name} must include a timezone.",
            )

    if (
        start_date is not None
        and end_date is not None
        and start_date > end_date
    ):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=(
                "start_date must be earlier than or equal to end_date."
            ),
        )

    audit_logs, total = list_audit_logs(
        db=db,
        user_id=user_id,
        action=action,
        trace_id=trace_id,
        start_date=start_date,
        end_date=end_date,
        limit=limit,
        offset=offset,
    )

    return {
        "audit_logs": audit_logs,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get(
    "/audit-logs/{audit_log_id}",
    response_model=AuditLogResponse,
)
def get_audit_log_details(
    audit_log_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    audit_log = get_audit_log(
        db=db,
        audit_log_id=audit_log_id,
    )

    if audit_log is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Audit log not found.",
        )

    return audit_log


# --------------------------------------------------
# ADMINISTRATOR MANAGEMENT
# --------------------------------------------------

@router.post(
    "/users",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_administrator(
    request: AdminCreateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    email = str(request.email).lower()

    existing_user = db.scalar(
        select(User).where(User.email == email)
    )

    if existing_user is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    new_admin = User(
        email=email,
        password_hash=get_password_hash(request.password),
        role="admin",
        is_active=True,
    )

    try:
        db.add(new_admin)
        db.flush()

        audit_entry = AuditLog(
            user_id=current_user.id,
            action="admin.created",
            trace_id=get_request_id(),
            details={
                "new_admin_id": str(new_admin.id),
                "new_admin_email": new_admin.email,
            },
        )

        db.add(audit_entry)
        db.commit()
        db.refresh(new_admin)

    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    except Exception:
        db.rollback()
        raise

    return UserResponse(
        id=str(new_admin.id),
        email=new_admin.email,
        role=new_admin.role,
    )
