from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import get_current_user
from app.models import (
    Brand,
    CartItem,
    Order,
    OrderItem,
    Product,
    PromoCode,
    User,
    UserRole,
    OrderStatus,
    PaymentMethod,
)
from app.schemas import CheckoutRequest, BuyNowRequest, OrderOut, RateOrderRequest
from app.api.routes.cart import build_cart
from app.services.notify import notify_user
from app.services.shipping import brand_shipping_fee

router = APIRouter(prefix="/orders", tags=["orders"])


def _wallet_destination(brand: Brand, method: PaymentMethod) -> str:
    if method == PaymentMethod.vodafone_cash:
        if not brand.vodafone_cash:
            raise HTTPException(400, "البراند لم يضف رقم فودافون كاش بعد")
        return brand.vodafone_cash
    if method == PaymentMethod.instapay:
        if not brand.instapay_number:
            raise HTTPException(400, "البراند لم يضف رقم إنستا باي بعد")
        return brand.instapay_number
    raise HTTPException(400, "اختر فودافون كاش أو إنستا باي")


def _require_wallet_proof(payload: CheckoutRequest | BuyNowRequest) -> None:
    if payload.payment_method in (PaymentMethod.vodafone_cash, PaymentMethod.instapay):
        if not payload.payment_proof_url:
            raise HTTPException(400, "ارفع سكرين التحويل قبل تأكيد الطلب")


def _compose_buyer_note(payload: CheckoutRequest | BuyNowRequest) -> str | None:
    parts: list[str] = []
    if payload.sender_phone:
        parts.append(f"محفظة المشتري: {payload.sender_phone}")
    if payload.buyer_note:
        parts.append(payload.buyer_note)
    return " · ".join(parts) if parts else None


def serialize_order(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        status=order.status,
        payment_method=order.payment_method,
        brand_id=order.brand_id,
        payment_destination=order.payment_destination,
        buyer_note=order.buyer_note,
        payment_proof_url=order.payment_proof_url,
        buyer_rating=order.buyer_rating,
        buyer_review=order.buyer_review,
        buyer_name=order.user.full_name if order.user else None,
        buyer_email=order.user.email if order.user else None,
        subtotal_egp=order.subtotal_egp,
        discount_amount_egp=order.discount_amount_egp,
        shipping_fee_egp=order.shipping_fee_egp,
        total_egp=order.total_egp,
        created_at=order.created_at,
        confirmed_at=order.confirmed_at,
        items=order.items,
    )


def _load_order(db: Session, order_id: int) -> Order | None:
    return (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.user))
        .filter(Order.id == order_id)
        .first()
    )


def _notify_brand_new_order(db: Session, order: Order, brand: Brand) -> None:
    if not brand.owner_id:
        return
    items = ", ".join(f"{it.product_name}×{it.quantity}" for it in order.items) or "منتجات"
    notify_user(
        db,
        user_id=brand.owner_id,
        title=f"طلب جديد #{order.id}",
        body=(
            f"اشترى {order.user.full_name if order.user else 'مشتري'} "
            f"({items}) بمبلغ {order.total_egp:.0f} ج.م — راجع سكرين التحويل وأكد الطلب."
        ),
        type="order",
    )


@router.post("/buy-now", response_model=OrderOut)
def buy_now(
    payload: BuyNowRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    product = (
        db.query(Product)
        .options(joinedload(Product.brand))
        .filter(Product.id == payload.product_id)
        .first()
    )
    if not product or not product.brand:
        raise HTTPException(404, "المنتج غير موجود")

    if payload.payment_method not in (PaymentMethod.vodafone_cash, PaymentMethod.instapay):
        raise HTTPException(400, "اختر فودافون كاش أو إنستا باي للدفع للبراند")
    _require_wallet_proof(payload)

    destination = _wallet_destination(product.brand, payload.payment_method)
    subtotal = round(product.price_egp * payload.quantity, 2)
    
    discount_amount = 0.0
    promo = None
    if payload.promo_code:
        code = payload.promo_code.strip().upper()
        promo = db.query(PromoCode).filter(PromoCode.code == code).first()
        if not promo or not promo.is_active or (promo.max_uses and promo.used_count >= promo.max_uses):
            raise HTTPException(400, "كود الخصم غير صحيح أو منتهي")
        if promo.brand_id and promo.brand_id != product.brand_id:
            raise HTTPException(400, "كود الخصم لا يسري على هذا البراند")
        discount_amount = round(subtotal * (promo.discount_percent / 100), 2)
        
    shipping = brand_shipping_fee(product.brand)
    total = round(subtotal - discount_amount + shipping, 2)

    order = Order(
        user_id=user.id,
        brand_id=product.brand_id,
        status=OrderStatus.pending,
        payment_method=payload.payment_method,
        payment_destination=destination,
        buyer_note=_compose_buyer_note(payload),
        payment_proof_url=payload.payment_proof_url,
        subtotal_egp=subtotal,
        discount_amount_egp=discount_amount,
        promo_code_id=promo.id if promo else None,
        shipping_fee_egp=shipping,
        total_egp=total,
    )
    db.add(order)
    
    if promo:
        promo.used_count += 1
        
    db.flush()
    db.add(
        OrderItem(
            order_id=order.id,
            product_id=product.id,
            product_name=product.name,
            unit_price_egp=product.price_egp,
            quantity=payload.quantity,
        )
    )
    db.flush()
    order = _load_order(db, order.id)
    assert order
    _notify_brand_new_order(db, order, product.brand)
    db.commit()
    order = _load_order(db, order.id)
    return serialize_order(order)


@router.post("/checkout", response_model=OrderOut)
def checkout(
    payload: CheckoutRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    cart = build_cart(db, user)
    if not cart.items:
        raise HTTPException(400, "السلة فارغة")

    items = (
        db.query(CartItem)
        .options(joinedload(CartItem.product).joinedload(Product.brand))
        .filter(CartItem.user_id == user.id)
        .all()
    )

    brands = {i.product.brand_id: i.product.brand for i in items if i.product.brand}
    if len(brands) != 1:
        raise HTTPException(
            400,
            "ادفع منتجات براند واحد فقط في الطلب — أو اشترِ من صفحة المنتج مباشرة",
        )
    brand = next(iter(brands.values()))
    if payload.payment_method not in (PaymentMethod.vodafone_cash, PaymentMethod.instapay):
        raise HTTPException(400, "اختر فودافون كاش أو إنستا باي")
    _require_wallet_proof(payload)
    destination = _wallet_destination(brand, payload.payment_method)

    discount_amount = 0.0
    promo = None
    if payload.promo_code:
        code = payload.promo_code.strip().upper()
        promo = db.query(PromoCode).filter(PromoCode.code == code).first()
        if not promo or not promo.is_active or (promo.max_uses and promo.used_count >= promo.max_uses):
            raise HTTPException(400, "كود الخصم غير صحيح أو منتهي")
        if promo.brand_id and promo.brand_id != brand.id:
            raise HTTPException(400, "كود الخصم لا يسري على هذا البراند")
        discount_amount = round(cart.subtotal_egp * (promo.discount_percent / 100), 2)

    total_egp = round(cart.subtotal_egp - discount_amount + cart.shipping_fee_egp, 2)

    order = Order(
        user_id=user.id,
        brand_id=brand.id,
        status=OrderStatus.pending,
        payment_method=payload.payment_method,
        payment_destination=destination,
        buyer_note=_compose_buyer_note(payload),
        payment_proof_url=payload.payment_proof_url,
        subtotal_egp=cart.subtotal_egp,
        discount_amount_egp=discount_amount,
        promo_code_id=promo.id if promo else None,
        shipping_fee_egp=cart.shipping_fee_egp,
        total_egp=total_egp,
    )
    db.add(order)
    
    if promo:
        promo.used_count += 1
        
    db.flush()

    for item in items:
        db.add(
            OrderItem(
                order_id=order.id,
                product_id=item.product_id,
                product_name=item.product.name,
                unit_price_egp=item.product.price_egp,
                quantity=item.quantity,
            )
        )
        db.delete(item)

    db.flush()
    order = _load_order(db, order.id)
    assert order
    _notify_brand_new_order(db, order, brand)
    db.commit()
    order = _load_order(db, order.id)
    return serialize_order(order)


@router.get("/mine", response_model=list[OrderOut])
def my_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.user))
        .filter(Order.user_id == user.id)
        .order_by(Order.created_at.desc())
        .limit(50)
        .all()
    )
    return [serialize_order(o) for o in rows]


@router.get("/brand/mine", response_model=list[OrderOut])
def brand_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role != UserRole.brand_owner:
        raise HTTPException(403, "متاح لأصحاب البراند فقط")
    brand = db.query(Brand).filter(Brand.owner_id == user.id).first()
    if not brand:
        raise HTTPException(404, "لا يوجد براند")
    rows = (
        db.query(Order)
        .options(joinedload(Order.items), joinedload(Order.user))
        .filter(Order.brand_id == brand.id)
        .order_by(Order.created_at.desc())
        .limit(100)
        .all()
    )
    return [serialize_order(o) for o in rows]


@router.post("/{order_id}/confirm-payment", response_model=OrderOut)
def confirm_payment(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if user.role != UserRole.brand_owner:
        raise HTTPException(403, "متاح لأصحاب البراند فقط")
    brand = db.query(Brand).filter(Brand.owner_id == user.id).first()
    if not brand:
        raise HTTPException(404, "لا يوجد براند")

    order = _load_order(db, order_id)
    if not order or order.brand_id != brand.id:
        raise HTTPException(404, "الطلب غير موجود")
    if order.status == OrderStatus.cancelled:
        raise HTTPException(400, "الطلب ملغي")
    if order.status == OrderStatus.confirmed:
        return serialize_order(order)

    order.status = OrderStatus.confirmed
    order.confirmed_at = datetime.now(timezone.utc)
    notify_user(
        db,
        user_id=order.user_id,
        title=f"تم تأكيد طلبك #{order.id}",
        body=(
            f"صاحب البراند ({brand.name}) أكد استلام التحويل لطلبك بمبلغ "
            f"{order.total_egp:.0f} ج.م. تقدر تقيّم الخدمة من صفحة طلباتك."
        ),
        type="order",
    )
    db.commit()
    order = _load_order(db, order_id)
    return serialize_order(order)


@router.post("/{order_id}/rate", response_model=OrderOut)
def rate_order(
    order_id: int,
    payload: RateOrderRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = _load_order(db, order_id)
    if not order or order.user_id != user.id:
        raise HTTPException(404, "الطلب غير موجود")
    if order.status != OrderStatus.confirmed:
        raise HTTPException(400, "قيّم بعد ما البائع يأكد الطلب")
    if order.buyer_rating is not None:
        raise HTTPException(400, "قيّمت الطلب ده قبل كده")

    order.buyer_rating = payload.rating
    order.buyer_review = payload.review

    brand = db.get(Brand, order.brand_id) if order.brand_id else None
    if brand:
        total = (brand.rating * brand.review_count) + payload.rating
        brand.review_count += 1
        brand.rating = round(total / brand.review_count, 2)
        if brand.owner_id:
            notify_user(
                db,
                user_id=brand.owner_id,
                title=f"تقييم جديد على طلب #{order.id}",
                body=f"المشتري أعطى {payload.rating}/5"
                + (f": {payload.review}" if payload.review else ""),
                type="order",
            )

    for item in order.items:
        product = db.get(Product, item.product_id)
        if product:
            product.rating = round((product.rating * 0.8) + (payload.rating * 0.2), 2)

    db.commit()
    order = _load_order(db, order_id)
    return serialize_order(order)


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = _load_order(db, order_id)
    if not order:
        raise HTTPException(404, "الطلب غير موجود")

    brand = db.query(Brand).filter(Brand.owner_id == user.id).first()
    is_seller = brand and order.brand_id == brand.id
    is_buyer = order.user_id == user.id
    if not is_seller and not is_buyer:
        raise HTTPException(403, "غير مسموح")
    if order.status == OrderStatus.confirmed:
        raise HTTPException(400, "لا يمكن إلغاء طلب مؤكد — تواصل مع الدعم")
    order.status = OrderStatus.cancelled
    if is_seller and order.user_id:
        notify_user(
            db,
            user_id=order.user_id,
            title=f"تم إلغاء طلبك #{order.id}",
            body="صاحب البراند ألغى الطلب. تواصل معه لو تم التحويل بالفعل.",
            type="order",
        )
    db.commit()
    order = _load_order(db, order_id)
    return serialize_order(order)


@router.get("/{order_id}", response_model=OrderOut)
def get_order(
    order_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    order = _load_order(db, order_id)
    if not order:
        raise HTTPException(404, "الطلب غير موجود")
    brand = db.query(Brand).filter(Brand.owner_id == user.id).first()
    is_seller = brand and order.brand_id == brand.id
    if order.user_id != user.id and not is_seller:
        raise HTTPException(403, "غير مسموح")
    return serialize_order(order)
