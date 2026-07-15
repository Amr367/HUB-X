"""Brand subscription activate / expire helpers."""

from datetime import datetime, timedelta, timezone

from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models import Brand, BrandStatus, User, UserRole


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _aware(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt


def expire_brand_if_needed(brand: Brand, db: Session) -> Brand:
    """If subscription ended, flip status to suspended (auto-close)."""
    if brand.status != BrandStatus.active:
        return brand
    expires = _aware(brand.subscription_expires_at)
    if expires and expires <= utcnow():
        brand.status = BrandStatus.suspended
        db.add(brand)
        db.commit()
        db.refresh(brand)
    return brand


def expire_stale_brands(db: Session) -> int:
    """Bulk-close any active brands past expiry. Returns count closed."""
    now = utcnow()
    rows = (
        db.query(Brand)
        .filter(
            Brand.status == BrandStatus.active,
            Brand.subscription_expires_at.is_not(None),
            Brand.subscription_expires_at <= now,
        )
        .all()
    )
    for brand in rows:
        brand.status = BrandStatus.suspended
    if rows:
        db.commit()
    return len(rows)


def active_brand_clause(now: datetime | None = None):
    """SQL filter: active and not past expiry."""
    now = now or utcnow()
    return (
        Brand.status == BrandStatus.active,
        or_(
            Brand.subscription_expires_at.is_(None),
            Brand.subscription_expires_at > now,
        ),
    )


def grant_subscription(
    brand: Brand,
    *,
    days: int,
    kind: str = "paid",
    extend: bool = False,
) -> Brand:
    """Activate or renew a brand for `days` days. kind: free | paid."""
    now = utcnow()
    start = now
    if extend and brand.status == BrandStatus.active:
        current_exp = _aware(brand.subscription_expires_at)
        if current_exp and current_exp > now:
            start = current_exp

    brand.status = BrandStatus.active
    if not brand.activated_at:
        brand.activated_at = now
    brand.subscription_days = days
    brand.subscription_kind = kind
    brand.subscription_expires_at = start + timedelta(days=days)

    if brand.owner and brand.owner.role != UserRole.brand_owner:
        brand.owner.role = UserRole.brand_owner

    return brand


def days_remaining(brand: Brand) -> int | None:
    expires = _aware(brand.subscription_expires_at)
    if not expires:
        return None
    delta = expires - utcnow()
    return max(0, int(delta.total_seconds() // 86400))
