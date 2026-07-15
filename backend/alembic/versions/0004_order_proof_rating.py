"""Add payment proof and rating columns on orders."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0004_order_proof_rating"
down_revision: Union[str, None] = "0003_subscription_expiry"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("orders", sa.Column("payment_proof_url", sa.String(500), nullable=True))
    op.add_column("orders", sa.Column("buyer_rating", sa.Integer(), nullable=True))
    op.add_column("orders", sa.Column("buyer_review", sa.String(500), nullable=True))


def downgrade() -> None:
    op.drop_column("orders", "buyer_review")
    op.drop_column("orders", "buyer_rating")
    op.drop_column("orders", "payment_proof_url")
