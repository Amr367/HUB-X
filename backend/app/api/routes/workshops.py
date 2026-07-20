from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_optional_user, require_admin
from app.models import Workshop, WorkshopBooking, WorkshopMode, User
from app.schemas import WorkshopOut, BookWorkshopRequest, WorkshopCreate, WorkshopUpdate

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


@router.post("", response_model=WorkshopOut, dependencies=[Depends(require_admin)])
def create_workshop(
    payload: WorkshopCreate,
    db: Session = Depends(get_db),
):
    w = Workshop(
        title=payload.title,
        instructor=payload.instructor,
        mode=payload.mode,
        event_date=payload.event_date,
        duration=payload.duration,
        price_egp=payload.price_egp,
        cover_url=payload.cover_url,
        description=payload.description,
    )
    db.add(w)
    db.commit()
    db.refresh(w)
    return serialize(w, set())


@router.put("/{workshop_id}", response_model=WorkshopOut, dependencies=[Depends(require_admin)])
def update_workshop(
    workshop_id: int,
    payload: WorkshopUpdate,
    db: Session = Depends(get_db),
):
    w = db.get(Workshop, workshop_id)
    if not w:
        raise HTTPException(404, "الكورس غير موجود")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(w, field, val)

    db.commit()
    db.refresh(w)
    return serialize(w, set())


@router.delete("/{workshop_id}", dependencies=[Depends(require_admin)])
def delete_workshop(
    workshop_id: int,
    db: Session = Depends(get_db),
):
    w = db.get(Workshop, workshop_id)
    if not w:
        raise HTTPException(404, "الكورس غير موجود")

    db.query(WorkshopBooking).filter(WorkshopBooking.workshop_id == workshop_id).delete()
    db.delete(w)
    db.commit()
    return {"message": "تم حذف الكورس بنجاح"}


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


@router.post("/{workshop_id}/cancel", response_model=WorkshopOut)
def cancel_workshop_booking(
    workshop_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    w = db.get(Workshop, workshop_id)
    if not w:
        raise HTTPException(404, "الكورس غير موجود")
    db.query(WorkshopBooking).filter(
        WorkshopBooking.user_id == user.id, WorkshopBooking.workshop_id == workshop_id
    ).delete()
    db.commit()
    return serialize(w, set())


