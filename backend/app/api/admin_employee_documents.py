from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin
from app.core.request_context import get_request_id
from app.models.audit import AuditLog
from app.models.employee_document import EmployeeDocument
from app.models.user import User
from app.schemas.employee_document_admin import (
    AdminEmployeeDocumentContentResponse,
    AdminEmployeeDocumentListResponse,
    AdminEmployeeDocumentResponse,
)
from app.services.employee_document_files import (
    extract_document_text,
    get_stored_file_path,
)


router = APIRouter(
    prefix="/api/v1/admin/employee-documents",
    tags=["Admin Employee Documents"],
)


def record_admin_access(
    db: Session,
    current_user: User,
    action: str,
    document: EmployeeDocument | None = None,
    extra_details: dict | None = None,
) -> None:
    details = dict(extra_details or {})

    if document is not None:
        details.update({
            "employee_document_id": str(document.id),
            "owner_user_id": str(document.owner_user_id),
            "original_filename": document.original_filename,
        })

    db.add(
        AuditLog(
            user_id=current_user.id,
            action=action,
            trace_id=get_request_id(),
            details=details,
        )
    )
    db.commit()


def get_admin_document(
    db: Session,
    document_id: UUID,
):
    result = db.execute(
        select(EmployeeDocument, User.email)
        .join(
            User,
            EmployeeDocument.owner_user_id == User.id,
        )
        .where(EmployeeDocument.id == document_id)
    ).first()

    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Employee document not found.",
        )

    document, owner_email = result
    return document, owner_email


def build_admin_document_response(
    document: EmployeeDocument,
    owner_email: str,
) -> dict:
    return {
        "id": document.id,
        "owner_user_id": document.owner_user_id,
        "owner_email": owner_email,
        "original_filename": document.original_filename,
        "content_type": document.content_type,
        "file_size": document.file_size,
        "status": document.status,
        "summary": document.summary,
        "error_message": document.error_message,
        "created_at": document.created_at,
        "processed_at": document.processed_at,
    }


@router.get(
    "",
    response_model=AdminEmployeeDocumentListResponse,
)
def list_all_employee_documents(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    total = db.scalar(
        select(func.count())
        .select_from(EmployeeDocument)
    ) or 0

    results = db.execute(
        select(EmployeeDocument, User.email)
        .join(
            User,
            EmployeeDocument.owner_user_id == User.id,
        )
        .order_by(EmployeeDocument.created_at.desc())
        .limit(limit)
        .offset(offset)
    ).all()

    documents = [
        build_admin_document_response(document, owner_email)
        for document, owner_email in results
    ]

    record_admin_access(
        db=db,
        current_user=current_user,
        action="employee_document.admin_listed",
        extra_details={
            "total_documents": total,
            "limit": limit,
            "offset": offset,
        },
    )

    return {
        "documents": documents,
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.get(
    "/{document_id}",
    response_model=AdminEmployeeDocumentResponse,
)
def get_employee_document_details(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    document, owner_email = get_admin_document(
        db,
        document_id,
    )

    record_admin_access(
        db=db,
        current_user=current_user,
        action="employee_document.admin_viewed_details",
        document=document,
    )

    return build_admin_document_response(
        document,
        owner_email,
    )


@router.get(
    "/{document_id}/content",
    response_model=AdminEmployeeDocumentContentResponse,
)
def read_employee_document_content(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    document, _ = get_admin_document(
        db,
        document_id,
    )

    try:
        file_path = get_stored_file_path(document.storage_key)
        content = extract_document_text(file_path)

    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document content is unavailable.",
        ) from exc

    record_admin_access(
        db=db,
        current_user=current_user,
        action="employee_document.admin_read_content",
        document=document,
    )

    return {
        "document_id": document.id,
        "original_filename": document.original_filename,
        "content": content,
    }


@router.get("/{document_id}/download")
def download_employee_document_original(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    document, _ = get_admin_document(
        db,
        document_id,
    )

    try:
        file_path = get_stored_file_path(document.storage_key)

    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored document file not found.",
        ) from exc

    record_admin_access(
        db=db,
        current_user=current_user,
        action="employee_document.admin_downloaded",
        document=document,
    )

    return FileResponse(
        path=file_path,
        media_type=document.content_type,
        filename=document.original_filename,
    )
