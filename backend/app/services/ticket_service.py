
from datetime import datetime, timezone
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from app.core.database import SessionLocal
from app.models.ticket import Ticket, TicketDraft
from app.models.audit import AuditLog



def create_ticket_draft(
    user_id: UUID,
    title: str,
    description: str,
    category: str,
    idempotency_key: str,
    trace_id: str | None = None,
):
    db = SessionLocal()

    try:
        existing = db.scalar(
            select(TicketDraft).where(
                TicketDraft.idempotency_key == idempotency_key
            )
        )

        if existing:
            if existing.user_id != user_id:
                raise PermissionError("Draft is unavailable.")

            return {
                "draft_id": existing.id,
                "title": existing.draft_data["title"],
                "description": existing.draft_data["description"],
                "category": existing.draft_data["category"],
                "status": existing.status,
                "message": "Existing draft returned.",
            }

        draft = TicketDraft(
            user_id=user_id,
            draft_data={
                "title": title,
                "description": description,
                "category": category,
            },
            status="pending",
            idempotency_key=idempotency_key,
        )

        db.add(draft)
        db.flush()

        db.add(
            AuditLog(
                user_id=user_id,
                action="ticket.draft_created",
                trace_id=trace_id,
                details={
                    "draft_id": str(draft.id),
                    "title": title,
                    "category": category,
                    "status": "pending",
                },
            )
        )

        db.commit()
        db.refresh(draft)

        return {
            "draft_id": draft.id,
            "title": title,
            "description": description,
            "category": category,
            "status": draft.status,
            "message": "Draft created. No ticket has been created yet.",
        }

    except IntegrityError:
        db.rollback()

        existing = db.scalar(
            select(TicketDraft).where(
                TicketDraft.idempotency_key == idempotency_key
            )
        )

        if existing:
            if existing.user_id != user_id:
                raise PermissionError("Draft is unavailable.")

            return {
                "draft_id": existing.id,
                "title": existing.draft_data["title"],
                "description": existing.draft_data["description"],
                "category": existing.draft_data["category"],
                "status": existing.status,
                "message": "Existing draft returned.",
            }

        raise

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()



def confirm_ticket_draft(
    user_id: UUID,
    draft_id: UUID,
    trace_id: str | None = None,
):
    db = SessionLocal()

    try:
        draft = db.scalar(
            select(TicketDraft)
            .where(
                TicketDraft.id == draft_id,
                TicketDraft.user_id == user_id,
            )
            .with_for_update()
        )

        if draft is None:
            raise PermissionError("Draft unavailable.")

        if draft.status == "confirmed":
            ticket = db.get(Ticket, draft.created_ticket_id)

            if ticket is None:
                raise RuntimeError("Confirmed ticket record is missing.")

            return {
                "ticket_id": ticket.id,
                "title": ticket.title,
                "category": ticket.category,
                "status": ticket.status,
                "message": (
                    "This draft was already confirmed. "
                    "Existing ticket returned."
                ),
            }

        if draft.status != "pending":
            raise ValueError("Only pending drafts can be confirmed.")

        ticket = Ticket(
            owner_id=user_id,
            title=draft.draft_data["title"],
            description=draft.draft_data["description"],
            category=draft.draft_data["category"],
            status="open",
        )

        db.add(ticket)
        db.flush()

        draft.status = "confirmed"
        draft.created_ticket_id = ticket.id
        draft.confirmed_at = datetime.now(timezone.utc)

        db.add(
            AuditLog(
                user_id=user_id,
                action="ticket.created",
                trace_id=trace_id,
                details={
                    "ticket_id": str(ticket.id),
                    "draft_id": str(draft.id),
                    "title": ticket.title,
                    "category": ticket.category,
                    "status": ticket.status,
                },
            )
        )

        db.commit()

        return {
            "ticket_id": ticket.id,
            "title": ticket.title,
            "category": ticket.category,
            "status": ticket.status,
            "message": "Ticket created successfully.",
        }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def cancel_ticket_draft(
    user_id: UUID,
    draft_id: UUID,
    trace_id: str | None = None,
):
    db = SessionLocal()

    try:
        draft = db.scalar(
            select(TicketDraft)
            .where(
                TicketDraft.id == draft_id,
                TicketDraft.user_id == user_id,
            )
            .with_for_update()
        )

        if draft is None:
            raise PermissionError("Draft unavailable.")

        if draft.status == "confirmed":
            raise ValueError(
                "A confirmed ticket cannot be cancelled as a draft."
            )

        if draft.status == "cancelled":
            return {
                "draft_id": draft.id,
                "status": "cancelled",
                "message": "This draft was already cancelled.",
            }

        draft.status = "cancelled"

        db.add(
            AuditLog(
                user_id=user_id,
                action="ticket.draft_cancelled",
                trace_id=trace_id,
                details={
                    "draft_id": str(draft.id),
                    "title": draft.draft_data["title"],
                    "category": draft.draft_data["category"],
                    "status": "cancelled",
                },
            )
        )

        db.commit()

        return {
            "draft_id": draft.id,
            "status": "cancelled",
            "message": "Draft cancelled. No ticket was created.",
        }

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def get_user_tickets(user_id: UUID):
    db = SessionLocal()

    try:
        tickets = db.scalars(
            select(Ticket)
            .where(Ticket.owner_id == user_id)
            .order_by(Ticket.created_at.desc())
        ).all()

        return [
            {
                "ticket_id": ticket.id,
                "title": ticket.title,
                "category": ticket.category,
                "status": ticket.status,
            }
            for ticket in tickets
        ]

    finally:
        db.close()


def get_user_ticket(user_id: UUID, ticket_id: UUID):
    db = SessionLocal()

    try:
        ticket = db.scalar(
            select(Ticket).where(
                Ticket.id == ticket_id,
                Ticket.owner_id == user_id,
            )
        )

        if ticket is None:
            raise PermissionError("Ticket unavailable.")

        return {
            "ticket_id": ticket.id,
            "title": ticket.title,
            "description": ticket.description,
            "category": ticket.category,
            "status": ticket.status,
        }

    finally:
        db.close()


def get_user_ticket_draft(user_id: UUID, draft_id: UUID):
    db = SessionLocal()

    try:
        draft = db.scalar(
            select(TicketDraft).where(
                TicketDraft.id == draft_id,
                TicketDraft.user_id == user_id,
            )
        )

        if draft is None:
            raise PermissionError("Draft unavailable.")

        return {
            "draft_id": draft.id,
            "title": draft.draft_data["title"],
            "description": draft.draft_data["description"],
            "category": draft.draft_data["category"],
            "status": draft.status,
        }

    finally:
        db.close()
