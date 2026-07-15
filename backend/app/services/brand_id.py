import io
import secrets
from datetime import datetime

import qrcode
from slugify import slugify

from app.core.config import get_settings


def make_slug(name: str) -> str:
    base = slugify(name, allow_unicode=False) or "brand"
    return base[:80]


def generate_brand_code(name: str) -> tuple[str, str]:
    """Return (brand_code, slug). Format: XHUB-<SLUG>-<YEAR>-<CODE>"""
    year = datetime.now().year
    slug = make_slug(name).upper().replace("-", "")[:20] or "BRAND"
    code = secrets.token_hex(2).upper()
    brand_code = f"XHUB-{slug}-{year}-{code}"
    return brand_code, make_slug(name)


def generate_qr_png_bytes(url: str) -> bytes:
    qr = qrcode.QRCode(version=1, box_size=8, border=2)
    qr.add_data(url)
    qr.make(fit=True)
    img = qr.make_image(fill_color="black", back_color="white")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def brand_public_url(slug: str) -> str:
    settings = get_settings()
    return f"{settings.FRONTEND_URL.rstrip('/')}/brand/{slug}"
