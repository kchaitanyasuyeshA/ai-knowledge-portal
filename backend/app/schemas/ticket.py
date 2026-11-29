
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, Field


TicketStatus = Literal[
    "open",
    "acknowledged",
    "under_consideration",
    "in_progress",
    "pending",
    "resolved",
    "closed",
]


class TicketDraftRequest(BaseModel):
    title: str = Field(min_length=5, max_length=255)
    description: str = Field(min_length=10, max_length=3000)
    category: Literal["access", "software", "general"]


class TicketDraftResponse(BaseModel):
    draft_id: UUID
    title: str
    description: str
    category: str
    status: str
    message: str


class TicketConfirmationResponse(BaseModel):
    ticket_id: UUID
    title: str
    category: str
    status: str
    message: str


class TicketCancellationResponse(BaseModel):
    draft_id: UUID
    status: str
    message: str


class TicketListItem(BaseModel):
    ticket_id: UUID
    title: str
    category: str
    status: str


class TicketHistoryItem(BaseModel):
    id: UUID
    previous_status: str
    new_status: str
    message: str | None
    admin_email: str
    created_at: datetime


class TicketDetailResponse(BaseModel):
    ticket_id: UUID
    title: str
    description: str
    category: str
    status: str
    updates: list[TicketHistoryItem] = Field(default_factory=list)


class TicketDraftDetailResponse(BaseModel):
    draft_id: UUID
    title: str
    description: str
    category: str
    status: str


# --------------------------------------------------
# ADMIN TICKET SCHEMAS
# --------------------------------------------------

class AdminTicketListItem(BaseModel):
    ticket_id: UUID
    owner_id: UUID
    employee_email: str
    title: str
    category: str
    status: str
    created_at: datetime


class AdminTicketListResponse(BaseModel):
    tickets: list[AdminTicketListItem]
    total: int
    limit: int
    offset: int


class TicketStatusUpdateRequest(BaseModel):
    status: TicketStatus
    message: str | None = Field(default=None, max_length=2000)


class AdminTicketDetailResponse(BaseModel):
    ticket_id: UUID
    owner_id: UUID
    employee_email: str
    title: str
    description: str
    category: str
    status: str
    created_at: datetime
    updates: list[TicketHistoryItem] = Field(default_factory=list)
