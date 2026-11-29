
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class CompanyPolicyResponse(BaseModel):
    id: UUID
    document_id: str
    title: str
    version: str
    file_name: str
    policy_category: str | None
    publication_status: str
    file_size_bytes: int | None
    mime_type: str | None
    uploaded_by: UUID | None
    published_at: datetime | None
    processed_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CompanyPolicyListResponse(BaseModel):
    policies: list[CompanyPolicyResponse]
    total: int


class EmployeePolicyResponse(BaseModel):
    id: UUID
    title: str
    version: str
    file_name: str
    policy_category: str | None
    published_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EmployeePolicyListResponse(BaseModel):
    policies: list[EmployeePolicyResponse]
    total: int
