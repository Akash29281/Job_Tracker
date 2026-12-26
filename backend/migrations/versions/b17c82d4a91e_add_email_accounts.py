"""add encrypted Gmail account connections

Revision ID: b17c82d4a91e
Revises: fc35f6875253
Create Date: 2026-12-25
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "b17c82d4a91e"
down_revision: Union[str, Sequence[str], None] = "fc35f6875253"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "email_accounts",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("provider", sa.String(length=30), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("encrypted_credentials", sa.Text(), nullable=False),
        sa.Column("connected_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"]),
        sa.UniqueConstraint("user_id", name="uq_email_accounts_user_id"),
    )
    op.create_index("ix_email_accounts_id", "email_accounts", ["id"])


def downgrade() -> None:
    op.drop_index("ix_email_accounts_id", table_name="email_accounts")
    op.drop_table("email_accounts")
