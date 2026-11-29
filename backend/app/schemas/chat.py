
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=4000)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Chat history messages cannot be empty.")

        return value.strip()


class ChatRequest(BaseModel):
    question: str = Field(
        min_length=1,
        max_length=2000,
        description="Question asked by the employee",
    )
    top_k: int = Field(default=5, ge=1, le=20)
    history: list[ChatMessage] = Field(default_factory=list, max_length=10)

    @field_validator("question")
    @classmethod
    def validate_question(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Question cannot be empty.")

        return value.strip()


class SourceReference(BaseModel):
    document_id: str
    version: str


class ChatResponse(BaseModel):
    answer: str
    sources: list[SourceReference]
