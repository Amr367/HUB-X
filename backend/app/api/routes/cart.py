from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import CartItem, Product, User, Brand
from app.schemas import CartOut, CartItemOut, CartUpdate
from app.api.routes.products import serialize_product
from app.services.shipping import brand_shipping_fee

router = APIRouter(prefix="/cart", tags=["cart"])


def _shipping_for_cart_items(items: list[CartItem]) -> float:
    brands: dict[int, Brand] = {}
    for item in items:
        if item.product and item.product.brand:
            brands[item.product.brand.id] = item.product.brand
    return round(sum(brand_shipping_fee(b) for b in brands.values()), 2)


def build_cart(db: Session, user: User) -> CartOut:
    items = (
        db.query(CartItem)
        .options(joinedload(CartItem.product).joinedload(Product.brand))
        .filter(CartItem.user_id == user.id)
        .all()
    )
    out_items = []
    subtotal = 0.0
    for item in items:
        subtotal += item.product.price_egp * item.quantity
        out_items.append(
            CartItemOut(
                id=item.id,
                product_id=item.product_id,
                quantity=item.quantity,
                product=serialize_product(item.product),
            )
        )
    shipping = _shipping_for_cart_items(items) if out_items else 0.0
    return CartOut(
        items=out_items,
        subtotal_egp=round(subtotal, 2),
        shipping_fee_egp=shipping,
        total_egp=round(subtotal + shipping, 2),
    )


@router.get("", response_model=CartOut)
def get_cart(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return build_cart(db, user)


@router.post("", response_model=CartOut)
def upsert_cart(
    payload: CartUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.get(Product, payload.product_id)
    if not product:
        raise HTTPException(404, "المنتج غير موجود")

    item = (
        db.query(CartItem)
        .filter(CartItem.user_id == user.id, CartItem.product_id == payload.product_id)
        .first()
    )
    if payload.quantity <= 0:
        if item:
            db.delete(item)
            db.commit()
        return build_cart(db, user)

    if item:
        item.quantity = payload.quantity
    else:
        item = CartItem(user_id=user.id, product_id=payload.product_id, quantity=payload.quantity)
        db.add(item)
    db.commit()
    return build_cart(db, user)


@router.post("/add/{product_id}", response_model=CartOut)
def add_one(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = db.get(Product, product_id)
    if not product:
        raise HTTPException(404, "المنتج غير موجود")
    item = (
        db.query(CartItem)
        .filter(CartItem.user_id == user.id, CartItem.product_id == product_id)
        .first()
    )
    if item:
        item.quantity += 1
    else:
        db.add(CartItem(user_id=user.id, product_id=product_id, quantity=1))
    db.commit()
    return build_cart(db, user)
