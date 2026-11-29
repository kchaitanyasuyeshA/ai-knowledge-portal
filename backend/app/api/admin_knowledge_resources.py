from pathlib import Path
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin
from app.models.admin_document import AdminDocument
from app.models.user import User
from app.schemas.admin_document import (
    AdminDocumentChatRequest,
    AdminDocumentChatResponse,
    AdminDocumentListResponse,
    AdminDocumentResponse,
)
from app.services.admin_document_files import (
    delete_stored_file,
    get_stored_file_path,
    save_uploaded_file,
)
from app.services.admin_document_processing import (
    process_admin_document,
)
from app.services.admin_document_chat import (
    generate_admin_document_answer,
)


router = APIRouter(
    prefix="/api/v1/admin/knowledge-resources",
    tags=["Admin Private Knowledge Resources"],
)


def get_owned_admin_document(
    db: Session,
    document_id: UUID,
    owner_user_id: UUID,
) -> AdminDocument:
    """
    Return a document only when it belongs to the requesting admin.

    A document belonging to another administrator is treated as
    not found to avoid exposing its existence.
    """

    document = db.scalar(
        select(AdminDocument).where(
            AdminDocument.id == document_id,
            AdminDocument.owner_user_id == owner_user_id,
        )
    )

    if document is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )

    return document


@router.post(
    "",
    response_model=AdminDocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_admin_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    original_filename = Path(file.filename or "").name

    if not original_filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A filename is required.",
        )

    try:
        storage_key, file_size, content_type = (
            await save_uploaded_file(file)
        )

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    document = AdminDocument(
        owner_user_id=current_user.id,
        original_filename=original_filename[:255],
        storage_key=storage_key,
        content_type=content_type,
        file_size=file_size,
        status="processing",
    )

    try:
        db.add(document)
        db.commit()
        db.refresh(document)

    except Exception:
        db.rollback()
        delete_stored_file(storage_key)
        raise

    try:
        process_admin_document(db, document)

    except Exception:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "The document was uploaded, but processing failed. "
                "Please try again or upload another document."
            ),
        )

    return document


@router.get(
    "",
    response_model=AdminDocumentListResponse,
)
def list_admin_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    documents = db.scalars(
        select(AdminDocument)
        .where(
            AdminDocument.owner_user_id == current_user.id
        )
        .order_by(AdminDocument.created_at.desc())
    ).all()

    return {
        "documents": documents,
        "total": len(documents),
    }


@router.get(
    "/{document_id}",
    response_model=AdminDocumentResponse,
)
def get_admin_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return get_owned_admin_document(
        db,
        document_id,
        current_user.id,
    )


@router.get("/{document_id}/download")
def download_admin_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    document = get_owned_admin_document(
        db,
        document_id,
        current_user.id,
    )

    try:
        file_path = get_stored_file_path(document.storage_key)

    except (ValueError, FileNotFoundError):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Stored document file not found.",
        )

    return FileResponse(
        path=file_path,
        media_type=document.content_type,
        filename=document.original_filename,
    )


@router.post(
    "/{document_id}/chat",
    response_model=AdminDocumentChatResponse,
)
def chat_with_admin_document(
    document_id: UUID,
    request: AdminDocumentChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    try:
        return generate_admin_document_answer(
            db=db,
            document_id=document_id,
            owner_user_id=current_user.id,
            question=request.question,
        )

    except LookupError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        ) from exc

    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc

    except Exception:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                "The document assistant is temporarily unavailable. "
                "Please try again."
            ),
        )
