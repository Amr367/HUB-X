from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session, joinedload

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user, require_admin
from datetime import datetime, timedelta
from sqlalchemy.sql import func
from app.models import (
    User,
    UserRole,
    Brand,
    BrandStatus,
    PlatformSettings,
    PaymentMethod,
    Product,
    CartItem,
    WishlistItem,
    Order,
    OrderItem,
    WorkshopBooking,
    BazaarRegistration,
    Notification,
    PasswordResetToken,
    PromoCode,
)
from app.schemas import (
    PlatformSettingsOut,
    PlatformSettingsUpdate,
    BrandOut,
    BrandSubscriptionOut,
    SubscribeBrandRequest,
    ActivateBrandRequest,
    AdminUserOut,
    AdminUserUpdate,
    UserOut,
    PromoCodeCreate,
    PromoCodeUpdate,
    PromoCodeOut,
)
from app.services.brand_id import generate_brand_code
from app.services.subscriptions import (
    expire_brand_if_needed,
    expire_stale_brands,
    grant_subscription,
)
from app.core.security import hash_password

router = APIRouter(tags=["admin-subscriptions"])
settings = get_settings()


def get_or_create_platform_settings(db: Session) -> PlatformSettings:
    row = db.get(PlatformSettings, 1)
    if row:
        return row
    row = PlatformSettings(
        id=1,
        brand_subscription_fee_egp=settings.BRAND_SUBSCRIPTION_FEE_EGP,
        admin_vodafone_cash=settings.ADMIN_VODAFONE_CASH,
        admin_instapay=settings.ADMIN_INSTAPAY,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def admin_pay_destination(ps: PlatformSettings, method: PaymentMethod) -> str:
    if method == PaymentMethod.vodafone_cash:
        if not ps.admin_vodafone_cash:
            raise HTTPException(400, "الإدمن لم يضبط رقم فودافون كاش بعد")
        return ps.admin_vodafone_cash
    if method == PaymentMethod.instapay:
        if not ps.admin_instapay:
            raise HTTPException(400, "الإدمن لم يضبط رقم إنستا باي بعد")
        return ps.admin_instapay
    raise HTTPException(400, "اختر فودافون كاش أو إنستا باي")


def get_subscription_fee(ps: PlatformSettings, plan: str) -> float:
    if plan == "free":
        return 0.0
    if plan == "pro_monthly":
        return ps.pro_monthly_egp
    if plan == "pro_quarterly":
        return ps.pro_quarterly_egp
    if plan == "pro_yearly":
        return ps.pro_yearly_egp
    if plan == "premium_monthly":
        return ps.premium_monthly_egp
    if plan == "premium_quarterly":
        return ps.premium_quarterly_egp
    if plan == "premium_yearly":
        return ps.premium_yearly_egp
    return ps.brand_subscription_fee_egp


@router.get("/subscriptions/pricing", response_model=PlatformSettingsOut)
def subscription_pricing(db: Session = Depends(get_db)):
    """أرقام الإدمن ورسوم الاشتراك — ظاهرة للطالب قبل الدفع."""
    return get_or_create_platform_settings(db)


@router.post("/subscriptions/apply", response_model=BrandOut)
def apply_subscription(
    payload: SubscribeBrandRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """طالب مسجّل يدفع للإدمن ويقدم طلب صاحب براند."""
    if user.role == UserRole.admin:
        raise HTTPException(400, "حساب الإدمن لا يشترك كبراند")
    if user.brand:
        raise HTTPException(400, "لديك براند بالفعل")

    ps = get_or_create_platform_settings(db)
    fee = get_subscription_fee(ps, payload.subscription_plan)

    if payload.subscription_plan == "free":
        if not ps.is_free_trial_active:
            raise HTTPException(400, "الباقة المجانية غير متاحة حالياً")
        paid_to = None
        status = BrandStatus.pending_subscription
        kind = "free"
    else:
        if not payload.subscription_payment_method:
            raise HTTPException(400, "يجب اختيار طريقة الدفع")
        if not payload.subscription_transfer_number:
            raise HTTPException(400, "يجب إدخال الرقم المحول منه")
        paid_to = admin_pay_destination(ps, payload.subscription_payment_method)
        status = BrandStatus.pending_subscription
        kind = "paid"

    brand_code, slug = generate_brand_code(payload.brand_name)
    base_slug = slug
    i = 1
    while db.query(Brand).filter(Brand.slug == slug).first():
        slug = f"{base_slug}-{i}"
        i += 1

    user.role = UserRole.brand_owner
    user.university_name = payload.university_name
    user.student_id = payload.student_id

    brand = Brand(
        owner_id=user.id,
        name=payload.brand_name,
        slug=slug,
        category=payload.brand_category,
        logo_url=payload.logo_url,
        about=payload.about
        or f"{payload.brand_name} — براند طلابي في فئة {payload.brand_category}.",
        location=payload.location or payload.university_name,
        rating=5.0,
        review_count=0,
        brand_code=brand_code,
        contact_email=user.email,
        status=status,
        subscription_plan=payload.subscription_plan,
        subscription_fee_egp=fee,
        subscription_payment_method=payload.subscription_payment_method if kind == "paid" else None,
        subscription_payment_proof_url=payload.subscription_payment_proof_url if kind == "paid" else None,
        subscription_transfer_number=payload.subscription_transfer_number if kind == "paid" else None,
        subscription_paid_to=paid_to,
        subscription_note=payload.subscription_note,
        subscription_kind=kind,
        activated_at=func.now() if status == BrandStatus.active else None,
        subscription_expires_at=func.now() + timedelta(days=60) if status == BrandStatus.active else None,
        subscription_days=60 if status == BrandStatus.active else None,
    )
    db.add(brand)
    db.commit()
    db.refresh(brand)
    return brand


@router.get("/admin/settings", response_model=PlatformSettingsOut)
def admin_get_settings(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return get_or_create_platform_settings(db)


@router.patch("/admin/settings", response_model=PlatformSettingsOut)
def admin_update_settings(
    payload: PlatformSettingsUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    row = get_or_create_platform_settings(db)
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        setattr(row, k, v)
    db.commit()
    db.refresh(row)
    return row


@router.get("/admin/subscriptions", response_model=list[BrandSubscriptionOut])
def admin_list_subscriptions(
    status_filter: str | None = "pending_subscription",
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    expire_stale_brands(db)
    q = db.query(Brand).options(joinedload(Brand.owner)).order_by(Brand.created_at.desc())
    if status_filter and status_filter != "all":
        q = q.filter(Brand.status == status_filter)
    rows = q.limit(100).all()
    return [
        BrandSubscriptionOut(
            brand=BrandOut.model_validate(b),
            owner_name=b.owner.full_name if b.owner else "",
            owner_email=b.owner.email if b.owner else "unknown@example.com",
            university_name=b.owner.university_name if b.owner else None,
            student_id=b.owner.student_id if b.owner else None,
        )
        for b in rows
    ]


@router.post("/admin/subscriptions/{brand_id}/activate", response_model=BrandOut)
def admin_activate_brand(
    brand_id: int,
    payload: ActivateBrandRequest | None = None,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    brand = db.get(Brand, brand_id)
    if not brand:
        raise HTTPException(404, "الطلب غير موجود")
    body = payload or ActivateBrandRequest()
    grant_subscription(
        brand,
        days=body.days,
        kind=body.kind,
        extend=False,
    )
    db.commit()
    db.refresh(brand)
    return brand


@router.post("/admin/subscriptions/{brand_id}/renew", response_model=BrandOut)
def admin_renew_brand(
    brand_id: int,
    payload: ActivateBrandRequest,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Extend / re-open after expiry (month paid, free days, etc.)."""
    brand = db.get(Brand, brand_id)
    if not brand:
        raise HTTPException(404, "البراند غير موجود")
    brand = expire_brand_if_needed(brand, db)
    grant_subscription(
        brand,
        days=payload.days,
        kind=payload.kind,
        extend=payload.extend or brand.status == BrandStatus.active,
    )
    db.commit()
    db.refresh(brand)
    return brand


@router.post("/admin/subscriptions/{brand_id}/reject", response_model=BrandOut)
def admin_reject_brand(
    brand_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    brand = db.get(Brand, brand_id)
    if not brand:
        raise HTTPException(404, "الطلب غير موجود")
    brand.status = BrandStatus.rejected
    db.commit()
    db.refresh(brand)
    return brand


def _admin_user_out(u: User) -> AdminUserOut:
    return AdminUserOut(
        id=u.id,
        full_name=u.full_name,
        email=u.email,
        phone=u.phone,
        role=u.role,
        university_name=u.university_name,
        student_id=u.student_id,
        brand_name=u.brand.name if u.brand else None,
        brand_status=u.brand.status.value if u.brand else None,
        created_at=u.created_at,
    )


def _delete_user_cascade(db: Session, user: User) -> None:
    """Remove a user and related rows (SQLite-safe, no ON DELETE CASCADE assumed)."""
    uid = user.id

    db.query(PasswordResetToken).filter(PasswordResetToken.user_id == uid).delete(synchronize_session=False)
    db.query(Notification).filter(Notification.user_id == uid).delete(synchronize_session=False)
    db.query(CartItem).filter(CartItem.user_id == uid).delete(synchronize_session=False)
    db.query(WishlistItem).filter(WishlistItem.user_id == uid).delete(synchronize_session=False)
    db.query(WorkshopBooking).filter(WorkshopBooking.user_id == uid).delete(synchronize_session=False)
    db.query(BazaarRegistration).filter(BazaarRegistration.user_id == uid).delete(synchronize_session=False)

    order_ids = [row[0] for row in db.query(Order.id).filter(Order.user_id == uid).all()]
    if order_ids:
        db.query(OrderItem).filter(OrderItem.order_id.in_(order_ids)).delete(synchronize_session=False)
        db.query(Order).filter(Order.id.in_(order_ids)).delete(synchronize_session=False)

    brand = db.query(Brand).filter(Brand.owner_id == uid).first()
    if brand:
        product_ids = [row[0] for row in db.query(Product.id).filter(Product.brand_id == brand.id).all()]
        if product_ids:
            db.query(CartItem).filter(CartItem.product_id.in_(product_ids)).delete(synchronize_session=False)
            db.query(WishlistItem).filter(WishlistItem.product_id.in_(product_ids)).delete(
                synchronize_session=False
            )
            db.query(Product).filter(Product.id.in_(product_ids)).delete(synchronize_session=False)

        brand_order_ids = [row[0] for row in db.query(Order.id).filter(Order.brand_id == brand.id).all()]
        for oid in brand_order_ids:
            # We must not query objects if we might raw-delete them. But we want to UPDATE.
            # Use raw update instead of loading objects to avoid session conflicts.
            db.query(Order).filter(Order.id == oid, Order.user_id != uid).update(
                {"brand_id": None}, synchronize_session=False
            )
        
        # Leftover orders are those that belong to the brand AND the user (user_id == uid).
        # But we already deleted all orders where user_id == uid at the top!
        # So there are no leftovers. We can safely remove the leftover logic.

        db.delete(brand)

    db.delete(user)


@router.get("/admin/users", response_model=list[AdminUserOut])
def admin_list_users(
    q: str | None = None,
    role: str | None = None,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    query = db.query(User).order_by(User.created_at.desc())
    if role and role != "all":
        query = query.filter(User.role == role)
    if q and q.strip():
        like = f"%{q.strip()}%"
        query = query.filter(
            (User.full_name.ilike(like)) | (User.email.ilike(like)) | (User.student_id.ilike(like))
        )
    users = query.limit(200).all()
    return [_admin_user_out(u) for u in users]


@router.patch("/admin/users/{user_id}", response_model=AdminUserOut)
def admin_update_user(
    user_id: int,
    payload: AdminUserUpdate,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404, "المستخدم غير موجود")

    data = payload.model_dump(exclude_unset=True)
    new_password = data.pop("new_password", None)

    if "email" in data and data["email"]:
        email = str(data["email"]).strip().lower()
        other = db.query(User).filter(User.email == email, User.id != user_id).first()
        if other:
            raise HTTPException(400, "البريد مستخدم بالفعل")
        data["email"] = email

    if "role" in data and data["role"] is not None:
        # prevent removing the last admin / demoting yourself accidentally into lockout
        if target.id == admin.id and data["role"] != UserRole.admin:
            raise HTTPException(400, "لا يمكنك إزالة صلاحية الإدمن من حسابك الحالي")
        if target.role == UserRole.admin and data["role"] != UserRole.admin:
            admins = db.query(User).filter(User.role == UserRole.admin).count()
            if admins <= 1:
                raise HTTPException(400, "لا يمكن إزالة آخر حساب إدمن")

    for k, v in data.items():
        setattr(target, k, v)

    if new_password:
        target.password_hash = hash_password(new_password)

    db.commit()
    db.refresh(target)
    return _admin_user_out(target)


@router.delete("/admin/users/{user_id}")
def admin_delete_user(
    user_id: int,
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    target = db.get(User, user_id)
    if not target:
        raise HTTPException(404, "المستخدم غير موجود")
    if target.id == admin.id:
        raise HTTPException(400, "لا يمكنك حذف حسابك الحالي")
    if target.role == UserRole.admin:
        admins = db.query(User).filter(User.role == UserRole.admin).count()
        if admins <= 1:
            raise HTTPException(400, "لا يمكن حذف آخر حساب إدمن")

    name = target.full_name
    _delete_user_cascade(db, target)
    db.commit()
    return {"message": f"تم حذف المستخدم: {name}"}


@router.get("/admin/promo-codes", response_model=list[PromoCodeOut])
def admin_list_promo_codes(
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    return db.query(PromoCode).order_by(PromoCode.created_at.desc()).limit(100).all()


@router.post("/admin/promo-codes", response_model=PromoCodeOut)
def admin_create_promo_code(
    payload: PromoCodeCreate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    code = payload.code.strip().upper()
    existing = db.query(PromoCode).filter(PromoCode.code == code).first()
    if existing:
        raise HTTPException(400, "هذا الكود موجود بالفعل")

    promo = PromoCode(
        code=code,
        discount_percent=payload.discount_percent,
        max_uses=payload.max_uses,
        is_active=payload.is_active,
    )
    db.add(promo)
    db.commit()
    db.refresh(promo)
    return promo


@router.patch("/admin/promo-codes/{promo_id}", response_model=PromoCodeOut)
def admin_update_promo_code(
    promo_id: int,
    payload: PromoCodeUpdate,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    promo = db.get(PromoCode, promo_id)
    if not promo:
        raise HTTPException(404, "كود الخصم غير موجود")

    data = payload.model_dump(exclude_unset=True)
    if "code" in data and data["code"]:
        data["code"] = data["code"].strip().upper()
        existing = db.query(PromoCode).filter(PromoCode.code == data["code"], PromoCode.id != promo_id).first()
        if existing:
            raise HTTPException(400, "هذا الكود مستخدم بالفعل")

    for k, v in data.items():
        setattr(promo, k, v)

    db.commit()
    db.refresh(promo)
    return promo


@router.delete("/admin/promo-codes/{promo_id}")
def admin_delete_promo_code(
    promo_id: int,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    promo = db.get(PromoCode, promo_id)
    if not promo:
        raise HTTPException(404, "كود الخصم غير موجود")

    # Rather than full delete which might break old orders, we could just deactivate.
    # But if they really want delete, we check if it's used.
    if promo.used_count > 0:
        raise HTTPException(400, "لا يمكن حذف كود تم استخدامه مسبقاً، قم بتعطيله بدلاً من ذلك")
        
    db.delete(promo)
    db.commit()
    return {"message": "تم حذف الكود"}

