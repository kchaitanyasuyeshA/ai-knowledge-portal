
import uuid
from datetime import datetime, timezone
from pathlib import Path
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_admin
from app.core.request_context import get_request_id

from app.models.audit import AuditLog
from app.models.knowledge import Document, DocumentChunk
from app.models.user import User

from app.schemas.company_policy import (
    CompanyPolicyListResponse,
    CompanyPolicyResponse,
    CompanyPolicyUpdateRequest,
    EmployeePolicyListResponse,
    EmployeePolicyResponse,
)

from app.services.company_policy_files import (
    delete_policy_file,
    get_policy_file_path,
    save_policy_file,
)
from app.services.company_policy_processing import process_company_policy
from app.services.notification_service import create_notification


admin_router = APIRouter(
    prefix="/api/v1/admin/company-policies",
    tags=["Admin Company Policies"],
)

employee_router = APIRouter(
    prefix="/api/v1/policies",
    tags=["Employee Company Policies"],
)


def _get_policy_or_404(
    db: Session,
    policy_id: UUID,
) -> Document:
    policy = db.scalar(
        select(Document).where(
            Document.id == policy_id,
            Document.document_type == "policy",
        )
    )

    if policy is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Company policy not found.",
        )

    return policy


def _record_policy_audit(
    db: Session,
    admin: User,
    action: str,
    policy: Document,
    extra_details: dict | None = None,
) -> None:
    details = {
        "policy_id": str(policy.id),
        "document_id": policy.document_id,
        "title": policy.title,
        "publication_status": policy.publication_status,
    }

    if extra_details:
        details.update(extra_details)

    db.add(
        AuditLog(
            user_id=admin.id,
            action=action,
            trace_id=get_request_id(),
            details=details,
        )
    )


# --------------------------------------------------
# ADMIN POLICY ENDPOINTS
# --------------------------------------------------

@admin_router.post(
    "",
    response_model=CompanyPolicyResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_company_policy(
    title: str = Form(..., min_length=2, max_length=255),
    version: str = Form(default="1.0", min_length=1, max_length=30),
    policy_category: str | None = Form(default=None, max_length=100),
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    try:
        storage_key, file_size, mime_type = await save_policy_file(file)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(exc),
        ) from exc

    original_filename = Path(file.filename or "policy").name

    policy = Document(
        document_id=f"POL-{uuid.uuid4().hex[:12].upper()}",
        title=title.strip(),
        version=version.strip(),
        access_level="employee",
        active=True,
        file_name=original_filename,
        document_type="policy",
        publication_status="processing",
        storage_key=storage_key,
        uploaded_by=current_user.id,
        policy_category=(
            policy_category.strip()
            if policy_category and policy_category.strip()
            else None
        ),
        file_size_bytes=file_size,
        mime_type=mime_type,
    )

    try:
        db.add(policy)
        db.commit()
        db.refresh(policy)

    except Exception:
        db.rollback()
        delete_policy_file(storage_key)
        raise

    try:
        chunk_count = process_company_policy(
            db=db,
            policy=policy,
        )

        _record_policy_audit(
            db=db,
            admin=current_user,
            action="company_policy.uploaded",
            policy=policy,
            extra_details={
                "file_name": original_filename,
                "file_size_bytes": file_size,
                "chunk_count": chunk_count,
            },
        )

        db.commit()
        db.refresh(policy)

    except Exception:
        db.rollback()

        failed_policy = db.scalar(
            select(Document).where(Document.id == policy.id)
        )

        if failed_policy is not None:
            failed_policy.publication_status = "failed"

            _record_policy_audit(
                db=db,
                admin=current_user,
                action="company_policy.processing_failed",
                policy=failed_policy,
                extra_details={
                    "file_name": original_filename,
                },
            )

            db.commit()
            db.refresh(failed_policy)

            return failed_policy

        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Policy processing failed.",
        )

    return policy


@admin_router.get(
    "",
    response_model=CompanyPolicyListResponse,
)
def list_company_policies(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    policies = db.scalars(
        select(Document)
        .where(Document.document_type == "policy")
        .order_by(Document.created_at.desc())
    ).all()

    return {
        "policies": policies,
        "total": len(policies),
    }


@admin_router.delete("/{policy_id}")
def delete_company_policy(
    policy_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    """Delete a policy record, its indexed chunks, and its stored file."""
    policy = _get_policy_or_404(db=db, policy_id=policy_id)
    storage_key = policy.storage_key
    deleted_details = {
        "policy_id": str(policy.id),
        "document_id": policy.document_id,
        "title": policy.title,
        "file_name": policy.file_name,
        "publication_status": policy.publication_status,
    }

    try:
        chunks = db.scalars(
            select(DocumentChunk).where(
                DocumentChunk.document_id == policy.id
            )
        ).all()
        for chunk in chunks:
            db.delete(chunk)

        db.add(
            AuditLog(
                user_id=current_user.id,
                action="company_policy.deleted",
                trace_id=get_request_id(),
                details=deleted_details,
            )
        )
        db.delete(policy)
        db.commit()
    except Exception:
        db.rollback()
        raise

    if storage_key:
        try:
            delete_policy_file(storage_key)
        except FileNotFoundError:
            pass

    return {"message": "Company policy deleted successfully.", **deleted_details}


@admin_router.get(
    "/{policy_id}",
    response_model=CompanyPolicyResponse,
)
def get_company_policy(
    policy_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    return _get_policy_or_404(
        db=db,
        policy_id=policy_id,
    )


@admin_router.patch(
    "/{policy_id}",
    response_model=CompanyPolicyResponse,
)
def update_company_policy(
    policy_id: UUID,
    payload: CompanyPolicyUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    policy = _get_policy_or_404(
        db=db,
        policy_id=policy_id,
    )

    changes = {}

    if payload.active is not None:
        if policy.active != payload.active:
            changes["active"] = {
                "old": policy.active,
                "new": payload.active,
            }
            policy.active = payload.active

    if payload.access_level is not None:
        if policy.access_level != payload.access_level:
            changes["access_level"] = {
                "old": policy.access_level,
                "new": payload.access_level,
            }
            policy.access_level = payload.access_level

    if not changes:
        return policy

    try:
        _record_policy_audit(
            db=db,
            admin=current_user,
            action="company_policy.updated",
            policy=policy,
            extra_details={
                "changes": changes,
            },
        )

        db.commit()
        db.refresh(policy)

    except Exception:
        db.rollback()
        raise

    return policy


@admin_router.post(
    "/{policy_id}/publish",
    response_model=CompanyPolicyResponse,
)
def publish_company_policy(
    policy_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    policy = _get_policy_or_404(
        db=db,
        policy_id=policy_id,
    )

    if policy.publication_status == "published":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This policy has already been published.",
        )

    if policy.publication_status != "ready":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Only successfully processed policies can be published. "
                f"Current status: {policy.publication_status}"
            ),
        )

    chunk_count = db.scalar(
        select(func.count())
        .select_from(DocumentChunk)
        .where(
            DocumentChunk.document_id == policy.id,
            DocumentChunk.embedding.is_not(None),
        )
    ) or 0

    total_chunks = db.scalar(
        select(func.count())
        .select_from(DocumentChunk)
        .where(DocumentChunk.document_id == policy.id)
    ) or 0

    if total_chunks == 0 or chunk_count != total_chunks:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Policy chunks or embeddings are incomplete.",
        )

    try:
        policy.publication_status = "published"
        policy.published_at = datetime.now(timezone.utc)
        policy.active = True
        policy.access_level = "employee"

        _record_policy_audit(
            db=db,
            admin=current_user,
            action="company_policy.published",
            policy=policy,
            extra_details={
                "chunk_count": total_chunks,
            },
        )

        employees = db.scalars(
            select(User).where(
                User.role == "employee",
                User.is_active.is_(True),
            )
        ).all()

        for employee in employees:
            create_notification(
                db=db,
                employee_id=employee.id,
                notification_type="policy",
                title="New company policy published",
                message=f'"{policy.title}" is now available.',
                reference_type="policy",
                reference_id=str(policy.id),
            )

        db.commit()
        db.refresh(policy)

    except Exception:
        db.rollback()
        raise

    return policy


@admin_router.get(
    "/{policy_id}/download",
)
def download_company_policy_as_admin(
    policy_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin),
):
    policy = _get_policy_or_404(
        db=db,
        policy_id=policy_id,
    )

    if not policy.storage_key:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Policy file is unavailable.",
        )

    try:
        file_path = get_policy_file_path(policy.storage_key)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Policy file was not found.",
        ) from exc

    return FileResponse(
        path=file_path,
        media_type=policy.mime_type or "application/octet-stream",
        filename=policy.file_name,
    )


# --------------------------------------------------
# EMPLOYEE POLICY ENDPOINTS
# --------------------------------------------------

@employee_router.get(
    "",
    response_model=EmployeePolicyListResponse,
)
def list_employee_policies(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "employee":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Employee access required.",
        )

    policies = db.scalars(
        select(Document)
        .where(
            Document.document_type == "policy",
            Document.publication_status == "published",
            Document.active.is_(True),
            Document.access_level == "employee",
        )
        .order_by(Document.published_at.desc())
    ).all()

    return {
        "policies": policies,
        "total": len(policies),
    }


@employee_router.get(
    "/{policy_id}/download",
)
def download_employee_policy(
    policy_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role != "employee":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Employee access required.",
        )

    policy = db.scalar(
        select(Document).where(
            Document.id == policy_id,
            Document.document_type == "policy",
            Document.publication_status == "published",
            Document.active.is_(True),
            Document.access_level == "employee",
        )
    )

    if policy is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Published policy not found.",
        )

    if not policy.storage_key:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Policy file is unavailable.",
        )

    try:
        file_path = get_policy_file_path(policy.storage_key)
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Policy file was not found.",
        ) from exc

    return FileResponse(
        path=file_path,
        media_type=policy.mime_type or "application/octet-stream",
        filename=policy.file_name,
    )
