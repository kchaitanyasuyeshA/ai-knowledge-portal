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
from app.core.dependencies import get_current_user
from app.models.employee_document import EmployeeDocument
from app.models.user import User
from app.schemas.employee_document import (
    EmployeeDocumentChatRequest,
    EmployeeDocumentChatResponse,
    EmployeeDocumentListResponse,
    EmployeeDocumentResponse,
)
from app.services.employee_document_files import (
    delete_stored_file,
    get_stored_file_path,
    save_uploaded_file,
)
from app.services.employee_document_processing import (
    process_employee_document,
)
from app.services.employee_document_chat import (
    generate_employee_document_answer,
)


router = APIRouter(
    prefix="/api/v1/employee/documents",
    tags=["Employee Private Documents"],
)


def get_owned_document(
    db: Session,
    document_id: UUID,
    owner_user_id: UUID,
) -> EmployeeDocument:
    document = db.scalar(
        select(EmployeeDocument).where(
            EmployeeDocument.id == document_id,
            EmployeeDocument.owner_user_id == owner_user_id,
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
    response_model=EmployeeDocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_employee_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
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

    document = EmployeeDocument(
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
        process_employee_document(db, document)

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
    response_model=EmployeeDocumentListResponse,
)
def list_employee_documents(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    documents = db.scalars(
        select(EmployeeDocument)
        .where(
            EmployeeDocument.owner_user_id == current_user.id
        )
        .order_by(EmployeeDocument.created_at.desc())
    ).all()

    return {
        "documents": documents,
        "total": len(documents),
    }


@router.get(
    "/{document_id}",
    response_model=EmployeeDocumentResponse,
)
def get_employee_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return get_owned_document(
        db,
        document_id,
        current_user.id,
    )


@router.get("/{document_id}/download")
def download_employee_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    document = get_owned_document(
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
    response_model=EmployeeDocumentChatResponse,
)
def chat_with_employee_document(
    document_id: UUID,
    request: EmployeeDocumentChatRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        return generate_employee_document_answer(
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
