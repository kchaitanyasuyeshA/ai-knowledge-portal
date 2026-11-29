
"""add ticket update history

Revision ID: c6c60f4ccb6b
Revises: 46d4d808063a
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "c6c60f4ccb6b"
down_revision: Union[str, Sequence[str], None] = "46d4d808063a"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "ticket_updates",
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("ticket_id", sa.UUID(), nullable=False),
        sa.Column("admin_id", sa.UUID(), nullable=False),
        sa.Column("previous_status", sa.String(length=30), nullable=False),
        sa.Column("new_status", sa.String(length=30), nullable=False),
        sa.Column("message", sa.Text(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["ticket_id"],
            ["tickets.id"],
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["admin_id"],
            ["users.id"],
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_index(
        "ix_ticket_updates_ticket_id",
        "ticket_updates",
        ["ticket_id"],
        unique=False,
    )

    op.create_index(
        "ix_ticket_updates_admin_id",
        "ticket_updates",
        ["admin_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        "ix_ticket_updates_admin_id",
        table_name="ticket_updates",
    )

    op.drop_index(
        "ix_ticket_updates_ticket_id",
        table_name="ticket_updates",
    )

    op.drop_table("ticket_updates")
