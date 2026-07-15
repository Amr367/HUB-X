"""Brand-controlled shipping fields."""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0005_brand_shipping"
down_revision: Union[str, None] = "0004_order_proof_rating"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "brands",
        sa.Column("offers_shipping", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.add_column(
        "brands",
        sa.Column("shipping_fee_egp", sa.Float(), nullable=False, server_default="0"),
    )


def downgrade() -> None:
    op.drop_column("brands", "shipping_fee_egp")
    op.drop_column("brands", "offers_shipping")
