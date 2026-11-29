"""add ticket draft confirmation fields

Revision ID: 71329864e38d
Revises: 90862782f56e
Create Date: 2026-11-12 11:38:36.919473

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = '71329864e38d'
down_revision: Union[str, Sequence[str], None] = '90862782f56e'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ticket_drafts",
        sa.Column("created_ticket_id", sa.UUID(), nullable=True),
    )

    op.add_column(
        "ticket_drafts",
        sa.Column(
            "confirmed_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
    )

    op.create_unique_constraint(
        "uq_ticket_draft_created_ticket",
        "ticket_drafts",
        ["created_ticket_id"],
    )

    op.create_foreign_key(
        "fk_ticket_drafts_created_ticket_id_tickets",
        "ticket_drafts",
        "tickets",
        ["created_ticket_id"],
        ["id"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "fk_ticket_drafts_created_ticket_id_tickets",
        "ticket_drafts",
        type_="foreignkey",
    )

    op.drop_constraint(
        "uq_ticket_draft_created_ticket",
        "ticket_drafts",
        type_="unique",
    )

    op.drop_column("ticket_drafts", "confirmed_at")
    op.drop_column("ticket_drafts", "created_ticket_id")
