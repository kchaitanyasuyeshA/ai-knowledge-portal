"""add employee private documents

Revision ID: 46d4d808063a
Revises: a295d32422cc
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
from pgvector.sqlalchemy import Vector


revision: str = "46d4d808063a"
down_revision: Union[str, Sequence[str], None] = "a295d32422cc"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "employee_documents",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("owner_user_id", sa.UUID(), nullable=False),
        sa.Column("original_filename", sa.String(length=255), nullable=False),
        sa.Column("storage_key", sa.String(length=255), nullable=False),
        sa.Column("content_type", sa.String(length=100), nullable=False),
        sa.Column("file_size", sa.Integer(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("error_message", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
        sa.ForeignKeyConstraint(
            ["owner_user_id"],
            ["users.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("storage_key"),
    )

    op.create_index(
        "ix_employee_documents_owner_user_id",
        "employee_documents",
        ["owner_user_id"],
    )

    op.create_index(
        "ix_employee_documents_status",
        "employee_documents",
        ["status"],
    )

    op.create_table(
        "employee_document_chunks",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("document_id", sa.UUID(), nullable=False),
        sa.Column("chunk_index", sa.Integer(), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("embedding", Vector(), nullable=True),
        sa.Column(
            "chunk_metadata",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["document_id"],
            ["employee_documents.id"],
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "document_id",
            "chunk_index",
            name="uq_employee_document_chunk_index",
        ),
    )

    op.create_index(
        "ix_employee_document_chunks_document_id",
        "employee_document_chunks",
        ["document_id"],
    )


def downgrade() -> None:
    op.drop_index(
        "ix_employee_document_chunks_document_id",
        table_name="employee_document_chunks",
    )
    op.drop_table("employee_document_chunks")

    op.drop_index(
        "ix_employee_documents_status",
        table_name="employee_documents",
    )
    op.drop_index(
        "ix_employee_documents_owner_user_id",
        table_name="employee_documents",
    )
    op.drop_table("employee_documents")
