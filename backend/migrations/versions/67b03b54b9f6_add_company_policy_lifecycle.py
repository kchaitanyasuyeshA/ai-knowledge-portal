
"""add company policy lifecycle

Revision ID: 67b03b54b9f6
Revises: 588b6921ecba
Create Date: 2026-11-23 16:04:41.743867

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "67b03b54b9f6"
down_revision: Union[str, Sequence[str], None] = "588b6921ecba"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.add_column(
        "documents",
        sa.Column(
            "document_type",
            sa.String(length=20),
            server_default="knowledge",
            nullable=False,
        ),
    )
    op.add_column(
        "documents",
        sa.Column(
            "publication_status",
            sa.String(length=20),
            server_default="published",
            nullable=False,
        ),
    )
    op.add_column(
        "documents",
        sa.Column("storage_key", sa.String(length=255), nullable=True),
    )
    op.add_column(
        "documents",
        sa.Column("uploaded_by", sa.UUID(), nullable=True),
    )
    op.add_column(
        "documents",
        sa.Column("policy_category", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "documents",
        sa.Column("file_size_bytes", sa.Integer(), nullable=True),
    )
    op.add_column(
        "documents",
        sa.Column("mime_type", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "documents",
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "documents",
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_index(
        op.f("ix_documents_document_type"),
        "documents",
        ["document_type"],
        unique=False,
    )
    op.create_index(
        op.f("ix_documents_publication_status"),
        "documents",
        ["publication_status"],
        unique=False,
    )
    op.create_index(
        op.f("ix_documents_uploaded_by"),
        "documents",
        ["uploaded_by"],
        unique=False,
    )

    op.create_foreign_key(
        "fk_documents_uploaded_by_users",
        "documents",
        "users",
        ["uploaded_by"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_constraint(
        "fk_documents_uploaded_by_users",
        "documents",
        type_="foreignkey",
    )

    op.drop_index(
        op.f("ix_documents_uploaded_by"),
        table_name="documents",
    )
    op.drop_index(
        op.f("ix_documents_publication_status"),
        table_name="documents",
    )
    op.drop_index(
        op.f("ix_documents_document_type"),
        table_name="documents",
    )

    op.drop_column("documents", "processed_at")
    op.drop_column("documents", "published_at")
    op.drop_column("documents", "mime_type")
    op.drop_column("documents", "file_size_bytes")
    op.drop_column("documents", "policy_category")
    op.drop_column("documents", "uploaded_by")
    op.drop_column("documents", "storage_key")
    op.drop_column("documents", "publication_status")
    op.drop_column("documents", "document_type")
