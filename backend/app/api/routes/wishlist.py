from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import WishlistItem, Product, User
from app.schemas import ProductOut
from app.api.routes.products import serialize_product

router = APIRouter(prefix="/wishlist", tags=["wishlist"])


@router.get("", response_model=list[ProductOut])
def list_wishlist(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(WishlistItem)
        .options(joinedload(WishlistItem.product).joinedload(Product.brand))
        .filter(WishlistItem.user_id == user.id)
        .all()
    )
    return [serialize_product(i.product) for i in items]


@router.post("/{product_id}", response_model=list[ProductOut])
def toggle_wishlist(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(404, "المنتج غير موجود")
    existing = (
        db.query(WishlistItem)
        .filter(WishlistItem.user_id == user.id, WishlistItem.product_id == product_id)
        .first()
    )
    if existing:
        db.delete(existing)
    else:
        db.add(WishlistItem(user_id=user.id, product_id=product_id))
    db.commit()
    items = (
        db.query(WishlistItem)
        .options(joinedload(WishlistItem.product).joinedload(Product.brand))
        .filter(WishlistItem.user_id == user.id)
        .all()
    )
    return [serialize_product(i.product) for i in items]


@router.get("/ids", response_model=list[int])
def wishlist_ids(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(WishlistItem.product_id).filter(WishlistItem.user_id == user.id).all()
    return [r[0] for r in rows]
