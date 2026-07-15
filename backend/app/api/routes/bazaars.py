from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_optional_user
from app.models import Bazaar, BazaarRegistration, User
from app.schemas import BazaarOut

router = APIRouter(prefix="/bazaars", tags=["bazaars"])


def serialize(b: Bazaar, registered_ids: set[int]) -> BazaarOut:
    return BazaarOut(
        id=b.id,
        name=b.name,
        university=b.university,
        location=b.location,
        event_date=b.event_date,
        event_time=b.event_time,
        vendor_count=b.vendor_count,
        cover_url=b.cover_url,
        description=b.description,
        is_registered=b.id in registered_ids,
    )


@router.get("", response_model=list[BazaarOut])
def list_bazaars(
    mine: bool = False,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    registered: set[int] = set()
    if user:
        registered = {
            r.bazaar_id
            for r in db.query(BazaarRegistration).filter(BazaarRegistration.user_id == user.id).all()
        }

    if mine:
        if not user:
            raise HTTPException(401, "يجب تسجيل الدخول")
        bazaars = (
            db.query(Bazaar)
            .join(BazaarRegistration)
            .filter(BazaarRegistration.user_id == user.id)
            .order_by(Bazaar.event_date.asc())
            .all()
        )
    else:
        bazaars = db.query(Bazaar).order_by(Bazaar.event_date.asc()).all()

    return [serialize(b, registered) for b in bazaars]


@router.post("/{bazaar_id}/register", response_model=BazaarOut)
def register_bazaar(
    bazaar_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    b = db.get(Bazaar, bazaar_id)
    if not b:
        raise HTTPException(404, "البازار غير موجود")
    existing = (
        db.query(BazaarRegistration)
        .filter(BazaarRegistration.user_id == user.id, BazaarRegistration.bazaar_id == bazaar_id)
        .first()
    )
    if not existing:
        db.add(BazaarRegistration(user_id=user.id, bazaar_id=bazaar_id))
        db.commit()
    return serialize(b, {bazaar_id})
