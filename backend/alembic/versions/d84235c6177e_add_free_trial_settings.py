"""add free trial settings

Revision ID: d84235c6177e
Revises: fa9672980427
Create Date: 2026-07-23 19:54:17.307324
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = 'd84235c6177e'
down_revision: Union[str, None] = 'fa9672980427'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column('platform_settings', sa.Column('is_free_trial_active', sa.Boolean(), nullable=False, server_default=sa.text('1')))
    op.add_column('platform_settings', sa.Column('free_trial_days', sa.Integer(), nullable=False, server_default=sa.text('60')))
    # ### end Alembic commands ###


def downgrade() -> None:
    op.drop_column('platform_settings', 'free_trial_days')
    op.drop_column('platform_settings', 'is_free_trial_active')
    # ### end Alembic commands ###
