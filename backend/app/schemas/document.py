from datetime import datetime
from uuid import UUID
from typing import Literal

from pydantic import BaseModel, ConfigDict, model_validator


class DocumentResponse(BaseModel):
    id: UUID
    document_id: str
    title: str
    version: str
    access_level: Literal["employee", "admin"]
    active: bool
    file_name: str
    document_type: Literal["knowledge", "policy"]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DocumentUpdateRequest(BaseModel):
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


class DocumentListResponse(BaseModel):
    documents: list[DocumentResponse]
    total: int
