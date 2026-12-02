"""add telemetry columns on phases table

Revision ID: 012
Revises: 011
Create Date: 2026-12-02

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

# revision identifiers, used by Alembic.
revision: str = "012"
down_revision: str | None = "011"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Add progress, last_message, error_message, and duration_ms columns to phases."""
    op.add_column("phases", sa.Column("progress", sa.Integer(), nullable=True))
    op.add_column("phases", sa.Column("last_message", sa.String(length=512), nullable=True))
    op.add_column("phases", sa.Column("error_message", sa.Text(), nullable=True))
    op.add_column("phases", sa.Column("duration_ms", sa.Integer(), nullable=True))


def downgrade() -> None:
    """Drop telemetry columns from phases."""
    op.drop_column("phases", "duration_ms")
    op.drop_column("phases", "error_message")
    op.drop_column("phases", "last_message")
    op.drop_column("phases", "progress")
