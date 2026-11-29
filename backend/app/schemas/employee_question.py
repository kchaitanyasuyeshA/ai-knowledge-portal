
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


EmployeeQuestionCategory = Literal[
    "question",
    "feedback",
    "suggestion",
    "clarification",
]

EmployeeQuestionStatus = Literal[
    "submitted",
    "under_review",
    "responded",
    "closed",
]


class EmployeeQuestionCreateRequest(BaseModel):
    subject: str = Field(
        min_length=5,
        max_length=255,
    )

    message: str = Field(
        min_length=10,
        max_length=5000,
    )

    category: EmployeeQuestionCategory


class EmployeeQuestionListItem(BaseModel):
    question_id: UUID
    subject: str
    category: str
    status: str
    created_at: datetime
    updated_at: datetime


class EmployeeQuestionDetailResponse(BaseModel):
    question_id: UUID
    subject: str
    message: str
    category: str
    status: str
    admin_response: str | None
    responded_at: datetime | None
    created_at: datetime
    updated_at: datetime


class EmployeeQuestionCreatedResponse(BaseModel):
    question_id: UUID
    subject: str
    category: str
    status: str
    message: str


class AdminEmployeeQuestionListItem(BaseModel):
    question_id: UUID
    employee_id: UUID
    employee_email: str
    subject: str
    category: str
    status: str
    created_at: datetime


class AdminEmployeeQuestionListResponse(BaseModel):
    questions: list[AdminEmployeeQuestionListItem]
    total: int


class AdminEmployeeQuestionDetailResponse(BaseModel):
    question_id: UUID
    employee_id: UUID
    employee_email: str
    subject: str
    message: str
    category: str
    status: str
    admin_response: str | None
    responded_by: UUID | None
    responded_at: datetime | None
    created_at: datetime
    updated_at: datetime


class AdminQuestionResponseRequest(BaseModel):
    response: str = Field(
        min_length=2,
        max_length=5000,
    )


class AdminQuestionStatusUpdateRequest(BaseModel):
    status: Literal[
        "submitted",
        "under_review",
        "closed",
    ]
