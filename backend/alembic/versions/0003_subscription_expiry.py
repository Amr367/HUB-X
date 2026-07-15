"""Add subscription expiry columns on brands."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0003_subscription_expiry"
down_revision: Union[str, None] = "0002_password_reset"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("brands", sa.Column("subscription_expires_at", sa.DateTime(timezone=True), nullable=True))
    op.add_column("brands", sa.Column("subscription_days", sa.Integer(), nullable=True))
    op.add_column("brands", sa.Column("subscription_kind", sa.String(20), nullable=True))


def downgrade() -> None:
    op.drop_column("brands", "subscription_kind")
    op.drop_column("brands", "subscription_days")
    op.drop_column("brands", "subscription_expires_at")
