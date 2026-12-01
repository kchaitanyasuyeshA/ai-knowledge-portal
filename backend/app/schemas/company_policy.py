
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, model_validator


class CompanyPolicyResponse(BaseModel):
    id: UUID
    document_id: str
    title: str
    version: str
    file_name: str
    policy_category: str | None
    publication_status: str
    access_level: Literal["employee", "admin"]
    active: bool
    file_size_bytes: int | None
    mime_type: str | None
    uploaded_by: UUID | None
    published_at: datetime | None
    processed_at: datetime | None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class CompanyPolicyUpdateRequest(BaseModel):
    active: bool | None = None
    access_level: Literal["employee", "admin"] | None = None

    @model_validator(mode="after")
    def validate_update_fields(self):
        if not self.model_fields_set:
            raise ValueError("At least one field must be provided.")

        if all(
            getattr(self, field) is None
            for field in self.model_fields_set
        ):
            raise ValueError("Update values cannot be null.")

        return self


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
