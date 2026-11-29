
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException

from app.core.dependencies import get_current_user
from app.core.request_context import get_request_id
from app.models.user import User

from app.schemas.ticket import (
    TicketDraftRequest,
    TicketDraftResponse,
    TicketConfirmationResponse,
    TicketCancellationResponse,
    TicketListItem,
    TicketDetailResponse,
    TicketDraftDetailResponse,
)

from app.services.ticket_service import (
    create_ticket_draft,
    confirm_ticket_draft,
    cancel_ticket_draft,
    get_user_tickets,
    get_user_ticket,
    get_user_ticket_draft,
)


router = APIRouter(
    prefix="/api/v1/tickets",
    tags=["Tickets"],
)


@router.post("/draft", response_model=TicketDraftResponse)
def create_draft(
    request: TicketDraftRequest,
    idempotency_key: str = Header(
        ...,
        alias="Idempotency-Key",
        min_length=8,
        max_length=100,
    ),
    current_user: User = Depends(get_current_user),
):
    try:
        return create_ticket_draft(
            user_id=current_user.id,
            title=request.title,
            description=request.description,
            category=request.category,
            idempotency_key=idempotency_key,
            trace_id=get_request_id(),
        )

    except PermissionError:
        raise HTTPException(
            status_code=404,
            detail="Draft unavailable.",
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to create ticket draft.",
        )


@router.post(
    "/draft/{draft_id}/confirm",
    response_model=TicketConfirmationResponse,
)
def confirm_draft(
    draft_id: UUID,
    current_user: User = Depends(get_current_user),
):
    try:
        return confirm_ticket_draft(
            user_id=current_user.id,
            draft_id=draft_id,
            trace_id=get_request_id(),
        )

    except PermissionError:
        raise HTTPException(
            status_code=404,
            detail="Draft unavailable.",
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to confirm ticket.",
        )


@router.post(
    "/draft/{draft_id}/cancel",
    response_model=TicketCancellationResponse,
)
def cancel_draft(
    draft_id: UUID,
    current_user: User = Depends(get_current_user),
):
    try:
        return cancel_ticket_draft(
            user_id=current_user.id,
            draft_id=draft_id,
            trace_id=get_request_id(),
        )

    except PermissionError:
        raise HTTPException(
            status_code=404,
            detail="Draft unavailable.",
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=409,
            detail=str(exc),
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to cancel draft.",
        )


@router.get("", response_model=list[TicketListItem])
def list_tickets(
    current_user: User = Depends(get_current_user),
):
    try:
        return get_user_tickets(
            user_id=current_user.id,
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve tickets.",
        )


@router.get(
    "/{ticket_id}",
    response_model=TicketDetailResponse,
)
def retrieve_ticket(
    ticket_id: UUID,
    current_user: User = Depends(get_current_user),
):
    try:
        return get_user_ticket(
            user_id=current_user.id,
            ticket_id=ticket_id,
        )

    except PermissionError:
        raise HTTPException(
            status_code=404,
            detail="Ticket unavailable.",
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve ticket.",
        )


@router.get(
    "/draft/{draft_id}",
    response_model=TicketDraftDetailResponse,
)
def retrieve_draft(
    draft_id: UUID,
    current_user: User = Depends(get_current_user),
):
    try:
        return get_user_ticket_draft(
            user_id=current_user.id,
            draft_id=draft_id,
        )

    except PermissionError:
        raise HTTPException(
            status_code=404,
            detail="Draft unavailable.",
        )

    except Exception:
        raise HTTPException(
            status_code=500,
            detail="Unable to retrieve draft.",
        )
