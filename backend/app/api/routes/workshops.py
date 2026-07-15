from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_optional_user
from app.models import Workshop, WorkshopBooking, WorkshopMode, User
from app.schemas import WorkshopOut, BookWorkshopRequest

router = APIRouter(prefix="/workshops", tags=["workshops"])


def serialize(w: Workshop, booked_ids: set[int]) -> WorkshopOut:
    return WorkshopOut(
        id=w.id,
        title=w.title,
        instructor=w.instructor,
        mode=w.mode,
        event_date=w.event_date,
        duration=w.duration,
        price_egp=w.price_egp,
        cover_url=w.cover_url,
        description=w.description,
        is_booked=w.id in booked_ids,
    )


@router.get("", response_model=list[WorkshopOut])
def list_workshops(
    mode: WorkshopMode | None = None,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(Workshop).order_by(Workshop.event_date.asc())
    if mode:
        q = q.filter(Workshop.mode == mode)
    workshops = q.all()
    booked: set[int] = set()
    if user:
        booked = {
            b.workshop_id
            for b in db.query(WorkshopBooking).filter(WorkshopBooking.user_id == user.id).all()
        }
    return [serialize(w, booked) for w in workshops]


@router.get("/{workshop_id}", response_model=WorkshopOut)
def get_workshop(
    workshop_id: int,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    w = db.get(Workshop, workshop_id)
    if not w:
        raise HTTPException(404, "الكورس غير موجود")
    booked: set[int] = set()
    if user:
        exists = (
            db.query(WorkshopBooking)
            .filter(WorkshopBooking.user_id == user.id, WorkshopBooking.workshop_id == workshop_id)
            .first()
        )
        if exists:
            booked.add(workshop_id)
    return serialize(w, booked)


@router.post("/{workshop_id}/book", response_model=WorkshopOut)
def book_workshop(
    workshop_id: int,
    payload: BookWorkshopRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.get(Workshop, workshop_id)
    if not w:
        raise HTTPException(404, "الكورس غير موجود")
    existing = (
        db.query(WorkshopBooking)
        .filter(WorkshopBooking.user_id == user.id, WorkshopBooking.workshop_id == workshop_id)
        .first()
    )
    if existing:
        return serialize(w, {workshop_id})

    db.add(
        WorkshopBooking(
            user_id=user.id,
            workshop_id=workshop_id,
            payment_method=payload.payment_method,
        )
    )
    db.commit()
    return serialize(w, {workshop_id})
