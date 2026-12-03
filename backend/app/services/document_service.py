
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.audit import AuditLog
from app.models.deleted_document import DeletedDocument
from app.models.knowledge import Document, DocumentChunk


def list_documents(db: Session) -> list[Document]:
    """Return knowledge records and published policies for the admin KB view."""

    return db.scalars(
        select(Document)
        .where(
            (Document.document_type == "knowledge")
            | (
                (Document.document_type == "policy")
                & (Document.publication_status == "published")
            )
        )
        .order_by(Document.document_id)
    ).all()


def get_document(
    db: Session,
    document_id: str,
) -> Document | None:
    """Retrieve one document using its external document ID."""

    return db.scalar(
        select(Document).where(
            Document.document_id == document_id
        )
    )


def update_document(
    db: Session,
    document_id: str,
    user_id: UUID,
    updates: dict,
    trace_id: str | None = None,
) -> Document | None:
    """
    Update administrator-controlled document fields.

    Record actual changes in the audit log within the same
    database transaction.
    """

    allowed_fields = {"active", "access_level"}

    if not updates:
        raise ValueError("At least one update field is required.")

    if not set(updates).issubset(allowed_fields):
        raise ValueError("Unsupported document update field.")

    document = get_document(db, document_id)

    if document is None:
        return None

    if document.document_type != "knowledge":
        raise ValueError(
            "Only Knowledge Documents can be updated through this endpoint."
        )

    changes = {}

    for field, new_value in updates.items():
        if new_value is None:
            raise ValueError("Update values cannot be null.")

        old_value = getattr(document, field)

        if old_value != new_value:
            changes[field] = {
                "old": old_value,
                "new": new_value,
            }

    if not changes:
        return document

    try:
        for field, change in changes.items():
            setattr(document, field, change["new"])

        audit_entry = AuditLog(
            user_id=user_id,
            action="document.updated",
            trace_id=trace_id,
            details={
                "document_id": document.document_id,
                "title": document.title,
                "changes": changes,
            },
        )

        db.add(audit_entry)
        db.commit()
        db.refresh(document)

        return document

    except Exception:
        db.rollback()
        raise


def delete_document(
    db: Session,
    document_id: str,
    user_id: UUID,
    trace_id: str | None = None,
) -> dict | None:
    """
    Permanently delete a Knowledge Document and its chunks.

    A deletion marker prevents fixture ingestion from recreating
    the document later. The deletion marker, audit entry, chunks,
    and document record are handled in one transaction.

    Returns deleted document details, or None if not found.
    """

    document = get_document(db, document_id)

    if document is None:
        return None

    if document.document_type != "knowledge":
        raise ValueError(
            "Company Policies must be deleted through the policy endpoint."
        )

    deleted_details = {
        "document_id": document.document_id,
        "title": document.title,
        "file_name": document.file_name,
    }

    try:
        marker = db.get(
            DeletedDocument,
            document.document_id,
        )

        if marker is None:
            db.add(
                DeletedDocument(
                    document_id=document.document_id,
                    deleted_by=user_id,
                )
            )

        chunks = db.scalars(
            select(DocumentChunk).where(
                DocumentChunk.document_id == document.id
            )
        ).all()

        for chunk in chunks:
            db.delete(chunk)

        db.add(
            AuditLog(
                user_id=user_id,
                action="document.deleted",
                trace_id=trace_id,
                details=deleted_details,
            )
        )

        db.delete(document)
        db.commit()

        return deleted_details

    except Exception:
        db.rollback()
        raise
