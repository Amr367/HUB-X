from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_active_brand_for_owner
from app.models import Brand, User, UserRole, Product, BrandStatus, PromoCode, BrandFollower, BrandProfileVisit
from app.schemas import BrandOut, BrandUpdate, ProductOut, ProductCreate, PromoCodeCreate, PromoCodeUpdate, PromoCodeOut
from app.services.brand_id import generate_qr_png_bytes, brand_public_url
from app.services.notify import notify_user
from app.services.subscriptions import (
    active_brand_clause,
    expire_brand_if_needed,
    expire_stale_brands,
)

router = APIRouter(prefix="/brands", tags=["brands"])


def _require_owner_brand(user: User, db: Session, *, require_active: bool = False) -> Brand:
    if user.role != UserRole.brand_owner:
        raise HTTPException(403, "متاح لأصحاب البراند فقط")
    brand = db.query(Brand).filter(Brand.owner_id == user.id).first()
    if not brand:
        raise HTTPException(404, "لا يوجد براند مرتبط بحسابك")
    brand = expire_brand_if_needed(brand, db)
    if require_active and brand.status != BrandStatus.active:
        if brand.status == BrandStatus.pending_subscription:
            raise HTTPException(
                403,
                "اشتراكك قيد المراجعة — الإدمن هيأكد التحويل ويشغّل حسابك",
            )
        if brand.status == BrandStatus.suspended:
            raise HTTPException(403, "انتهى اشتراك البراند — تواصل مع الإدمن للتجديد")
        raise HTTPException(403, "حساب البراند غير مفعّل")
    return brand


def _product_out(p: Product, brand: Brand) -> ProductOut:
    return ProductOut(
        id=p.id,
        brand_id=p.brand_id,
        name=p.name,
        description=p.description,
        price_egp=p.price_egp,
        image_url=p.image_url,
        category=p.category,
        rating=p.rating,
        brand_name=brand.name,
        brand_slug=brand.slug,
        vodafone_cash=brand.vodafone_cash,
        instapay_number=brand.instapay_number,
        offers_shipping=bool(brand.offers_shipping),
        shipping_fee_egp=float(brand.shipping_fee_egp or 0) if brand.offers_shipping else 0.0,
    )


@router.get("/me", response_model=BrandOut)
def get_my_brand(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _require_owner_brand(user, db)


@router.patch("/me", response_model=BrandOut)
def update_my_brand(
    payload: BrandUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = _require_owner_brand(user, db, require_active=False)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(brand, field, value)
    if not brand.offers_shipping:
        brand.shipping_fee_egp = 0.0
    elif brand.shipping_fee_egp is None or brand.shipping_fee_egp < 0:
        brand.shipping_fee_egp = 0.0
    db.commit()
    db.refresh(brand)
    return brand


@router.get("/me/products", response_model=list[ProductOut])
def my_products(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    brand = _require_owner_brand(user, db, require_active=True)
    products = (
        db.query(Product)
        .filter(Product.brand_id == brand.id)
        .order_by(Product.created_at.desc())
        .all()
    )
    return [_product_out(p, brand) for p in products]


@router.post("/me/products", response_model=ProductOut)
def create_product(
    payload: ProductCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = _require_owner_brand(user, db, require_active=True)
    
    if brand.subscription_plan == "free":
        count = db.query(Product).filter(Product.brand_id == brand.id).count()
        if count >= 5:
            raise HTTPException(400, "لقد وصلت للحد الأقصى (5 منتجات) في الباقة المجانية. يرجى الترقية لإضافة المزيد.")
            
    product = Product(
        brand_id=brand.id,
        name=payload.name,
        description=payload.description,
        price_egp=payload.price_egp,
        image_url=payload.image_url,
        category=payload.category or brand.category,
    )
    db.add(product)
    db.commit()
    db.refresh(product)
    
    if brand.subscription_plan and brand.subscription_plan.startswith("premium_"):
        followers = db.query(BrandFollower).filter(BrandFollower.brand_id == brand.id).all()
        for f in followers:
            notify_user(
                db,
                user_id=f.user_id,
                title=f"منتج جديد من {brand.name}",
                body=f"تمت إضافة منتج جديد: {product.name}",
                type="system"
            )
        if followers:
            db.commit()

    return _product_out(product, brand)


@router.delete("/me/products/{product_id}")
def delete_product(
    product_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = _require_owner_brand(user, db, require_active=True)
    product = (
        db.query(Product)
        .filter(Product.id == product_id, Product.brand_id == brand.id)
        .first()
    )
    if not product:
        raise HTTPException(404, "المنتج غير موجود")
    db.delete(product)
    db.commit()
    return {"ok": True}


@router.get("/me/promo-codes", response_model=list[PromoCodeOut])
def my_promo_codes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    brand = _require_owner_brand(user, db, require_active=True)
    return db.query(PromoCode).filter(PromoCode.brand_id == brand.id).order_by(PromoCode.created_at.desc()).all()


@router.post("/me/promo-codes", response_model=PromoCodeOut)
def create_promo_code(
    payload: PromoCodeCreate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = _require_owner_brand(user, db, require_active=True)
    if not brand.subscription_plan or not brand.subscription_plan.startswith("premium_"):
        raise HTTPException(403, "هذه الميزة متاحة فقط في الباقة المميزة (Premium)")
    
    code_upper = payload.code.strip().upper()
    existing = db.query(PromoCode).filter(PromoCode.code == code_upper).first()
    if existing:
        raise HTTPException(400, "كود الخصم موجود بالفعل")

    promo = PromoCode(
        brand_id=brand.id,
        code=code_upper,
        discount_percent=payload.discount_percent,
        max_uses=payload.max_uses,
        is_active=payload.is_active,
    )
    db.add(promo)
    db.commit()
    db.refresh(promo)
    return promo


@router.patch("/me/promo-codes/{promo_id}", response_model=PromoCodeOut)
def update_promo_code(
    promo_id: int,
    payload: PromoCodeUpdate,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = _require_owner_brand(user, db, require_active=True)
    promo = db.query(PromoCode).filter(PromoCode.id == promo_id, PromoCode.brand_id == brand.id).first()
    if not promo:
        raise HTTPException(404, "الكود غير موجود")

    if payload.code is not None:
        code_upper = payload.code.strip().upper()
        existing = db.query(PromoCode).filter(PromoCode.code == code_upper, PromoCode.id != promo_id).first()
        if existing:
            raise HTTPException(400, "كود الخصم موجود بالفعل")
        promo.code = code_upper

    if payload.discount_percent is not None:
        promo.discount_percent = payload.discount_percent
    if payload.max_uses is not None:
        promo.max_uses = payload.max_uses
    if payload.is_active is not None:
        promo.is_active = payload.is_active

    db.commit()
    db.refresh(promo)
    return promo


@router.delete("/me/promo-codes/{promo_id}")
def delete_promo_code(
    promo_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    brand = _require_owner_brand(user, db, require_active=True)
    promo = db.query(PromoCode).filter(PromoCode.id == promo_id, PromoCode.brand_id == brand.id).first()
    if not promo:
        raise HTTPException(404, "الكود غير موجود")
    
    if promo.used_count > 0:
        raise HTTPException(400, "لا يمكن حذف كود تم استخدامه. يمكنك إيقاف تفعيله فقط.")

    db.delete(promo)
    db.commit()
    return {"ok": True}


@router.get("", response_model=list[BrandOut])
def list_brands(top: bool = False, limit: int = 20, db: Session = Depends(get_db)):
    expire_stale_brands(db)
    q = db.query(Brand).filter(*active_brand_clause())
    if top:
        q = q.order_by(Brand.rating.desc(), Brand.review_count.desc())
    else:
        q = q.order_by(Brand.created_at.desc())
    return q.limit(limit).all()


@router.get("/{slug}", response_model=BrandOut)
def get_brand(slug: str, db: Session = Depends(get_db)):
    expire_stale_brands(db)
    brand = db.query(Brand).filter(Brand.slug == slug, *active_brand_clause()).first()
    if not brand:
        raise HTTPException(404, "البراند غير موجود")
    return brand


@router.get("/{slug}/products", response_model=list[ProductOut])
def brand_products(slug: str, db: Session = Depends(get_db)):
    expire_stale_brands(db)
    brand = db.query(Brand).filter(Brand.slug == slug, *active_brand_clause()).first()
    if not brand:
        raise HTTPException(404, "البراند غير موجود")
    products = (
        db.query(Product)
        .filter(Product.brand_id == brand.id)
        .order_by(Product.created_at.desc())
        .all()
    )
    return [_product_out(p, brand) for p in products]


@router.get("/{slug}/qr")
def brand_qr(slug: str, db: Session = Depends(get_db)):
    brand = db.query(Brand).filter(Brand.slug == slug).first()
    if not brand:
        raise HTTPException(404, "البراند غير موجود")
    url = brand_public_url(brand.slug)
    png = generate_qr_png_bytes(url)
    return Response(content=png, media_type="image/png")

@router.post("/{brand_id}/follow")
def toggle_follow(brand_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    brand = db.query(Brand).filter(Brand.id == brand_id).first()
    if not brand:
        raise HTTPException(404, "البراند غير موجود")
    
    follower = db.query(BrandFollower).filter(BrandFollower.user_id == user.id, BrandFollower.brand_id == brand_id).first()
    if follower:
        db.delete(follower)
        db.commit()
        return {"ok": True, "following": False}
    else:
        new_follower = BrandFollower(user_id=user.id, brand_id=brand_id)
        db.add(new_follower)
        db.commit()
        return {"ok": True, "following": True}

@router.post("/{brand_id}/visit")
def record_visit(brand_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    brand = db.query(Brand).filter(Brand.id == brand_id).first()
    if not brand:
        raise HTTPException(404, "البراند غير موجود")
    if brand.owner_id == user.id:
        return {"ok": True}
        
    visit = BrandProfileVisit(brand_id=brand_id, user_id=user.id)
    db.add(visit)
    db.commit()
    return {"ok": True}

@router.get("/me/analytics")
def get_analytics(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    brand = _require_owner_brand(user, db, require_active=True)
    if not brand.subscription_plan or not brand.subscription_plan.startswith("premium_"):
        raise HTTPException(403, "هذه الميزة متاحة فقط في الباقة المميزة (Premium)")
        
    visits_count = db.query(BrandProfileVisit).filter(BrandProfileVisit.brand_id == brand.id).count()
    followers_count = db.query(BrandFollower).filter(BrandFollower.brand_id == brand.id).count()
    
    return {
        "visits": visits_count,
        "followers": followers_count,
    }
