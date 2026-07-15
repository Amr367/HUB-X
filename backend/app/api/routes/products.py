from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.models import Product, Brand
from app.schemas import ProductOut, CategoryOut
from app.services.subscriptions import active_brand_clause, expire_stale_brands

router = APIRouter(prefix="/products", tags=["products"])

CATEGORIES = [
    CategoryOut(id="clothing", name_ar="ملابس", icon="👕"),
    CategoryOut(id="cosmetics", name_ar="مستحضرات", icon="💄"),
    CategoryOut(id="accessories", name_ar="إكسسوارات", icon="💍"),
    CategoryOut(id="shoes", name_ar="أحذية", icon="👟"),
    CategoryOut(id="bags", name_ar="شنط", icon="👜"),
    CategoryOut(id="food", name_ar="أكل ومشروبات", icon="🍪"),
    CategoryOut(id="other", name_ar="أخرى", icon="✨"),
]


def serialize_product(p: Product) -> ProductOut:
    brand = p.brand
    return ProductOut(
        id=p.id,
        brand_id=p.brand_id,
        name=p.name,
        description=p.description,
        price_egp=p.price_egp,
        image_url=p.image_url,
        category=p.category,
        rating=p.rating,
        brand_name=brand.name if brand else None,
        brand_slug=brand.slug if brand else None,
        vodafone_cash=brand.vodafone_cash if brand else None,
        instapay_number=brand.instapay_number if brand else None,
        offers_shipping=bool(brand.offers_shipping) if brand else False,
        shipping_fee_egp=float(brand.shipping_fee_egp or 0) if brand and brand.offers_shipping else 0.0,
    )


@router.get("/categories", response_model=list[CategoryOut])
def categories():
    return CATEGORIES


@router.get("", response_model=list[ProductOut])
def list_products(
    q: str | None = None,
    category: str | None = None,
    newest: bool = False,
    limit: int = Query(24, le=100),
    db: Session = Depends(get_db),
):
    expire_stale_brands(db)
    query = db.query(Product).options(joinedload(Product.brand)).join(Brand).filter(
        *active_brand_clause()
    )
    if q:
        like = f"%{q}%"
        query = query.filter(Product.name.ilike(like))
    if category:
        query = query.filter(Product.category.ilike(f"%{category}%"))
    if newest:
        query = query.order_by(Product.created_at.desc())
    else:
        query = query.order_by(Product.rating.desc())
    products = query.limit(limit).all()
    return [serialize_product(p) for p in products]


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    expire_stale_brands(db)
    p = (
        db.query(Product)
        .options(joinedload(Product.brand))
        .join(Brand)
        .filter(Product.id == product_id, *active_brand_clause())
        .first()
    )
    if not p:
        raise HTTPException(404, "المنتج غير موجود")
    return serialize_product(p)
