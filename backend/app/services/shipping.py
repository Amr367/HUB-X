from app.models import Brand


def brand_shipping_fee(brand: Brand | None) -> float:
    """Shipping cost set by the brand owner (0 if they don't offer shipping)."""
    if not brand or not getattr(brand, "offers_shipping", False):
        return 0.0
    return round(float(brand.shipping_fee_egp or 0), 2)
