from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class AdminEmployeeDocumentResponse(BaseModel):
    id: UUID
    owner_user_id: UUID
    owner_email: str
    original_filename: str
    content_type: str
    file_size: int
    status: str
    summary: str | None = None
    error_message: str | None = None
    created_at: datetime
    processed_at: datetime | None = None


class AdminEmployeeDocumentListResponse(BaseModel):
    documents: list[AdminEmployeeDocumentResponse]
    total: int
    limit: int
    offset: int


class AdminEmployeeDocumentContentResponse(BaseModel):
    document_id: UUID
    original_filename: str
    content: str
