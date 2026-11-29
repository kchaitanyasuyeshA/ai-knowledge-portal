from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


class EmployeeDocumentResponse(BaseModel):
    id: UUID
    original_filename: str
    content_type: str
    file_size: int
    status: str
    summary: str | None = None
    created_at: datetime
    processed_at: datetime | None = None


class EmployeeDocumentListResponse(BaseModel):
    documents: list[EmployeeDocumentResponse]
    total: int


class EmployeeDocumentChatRequest(BaseModel):
    question: str = Field(
        min_length=1,
        max_length=2000,
        description="Question about the selected private document",
    )

    @field_validator("question")
    @classmethod
    def validate_question(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Question cannot be empty.")
        return value.strip()


class EmployeeDocumentChatResponse(BaseModel):
    answer: str
    document_id: UUID
