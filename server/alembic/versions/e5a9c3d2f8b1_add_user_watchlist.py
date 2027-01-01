"""add user watchlist

Revision ID: e5a9c3d2f8b1
Revises: d4e8b2c1f7a9
Create Date: 2027-01-01 10:00:00.000000

"""

from typing import Sequence, Union

import sqlalchemy as sa
import sqlmodel

from alembic import op

# revision identifiers, used by Alembic.
revision: str = "e5a9c3d2f8b1"
down_revision: Union[str, Sequence[str], None] = "d4e8b2c1f7a9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    op.create_table(
        "user_watchlist",
        sa.Column("user_id", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("symbol", sqlmodel.sql.sqltypes.AutoString(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("user_id", "symbol"),
    )


def downgrade() -> None:
    """Downgrade schema."""
    op.drop_table("user_watchlist")
