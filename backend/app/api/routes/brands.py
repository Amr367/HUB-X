from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import get_current_user, get_active_brand_for_owner
from app.models import Brand, User, UserRole, Product, BrandStatus
from app.schemas import BrandOut, BrandUpdate, ProductOut, ProductCreate
from app.services.brand_id import generate_qr_png_bytes, brand_public_url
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
