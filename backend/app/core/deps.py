from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import decode_access_token
from app.models import User, UserRole, Brand, BrandStatus
from app.services.subscriptions import expire_brand_if_needed

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")
oauth2_scheme_optional = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> User:
    user_id = decode_access_token(token)
    if not user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="رمز غير صالح")
    user = db.get(User, int(user_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="المستخدم غير موجود")
    return user


def get_optional_user(
    token: str | None = Depends(oauth2_scheme_optional),
    db: Session = Depends(get_db),
) -> User | None:
    if not token:
        return None
    user_id = decode_access_token(token)
    if not user_id:
        return None
    return db.get(User, int(user_id))


def require_admin(user: User = Depends(get_current_user)) -> User:
    if user.role != UserRole.admin:
        raise HTTPException(403, "متاح لمسؤول المنصة فقط")
    return user


def get_active_brand_for_owner(user: User, db: Session) -> Brand:
    if user.role != UserRole.brand_owner:
        raise HTTPException(403, "متاح لأصحاب البراند فقط")
    brand = db.query(Brand).filter(Brand.owner_id == user.id).first()
    if not brand:
        raise HTTPException(404, "لا يوجد براند مرتبط بحسابك")
    brand = expire_brand_if_needed(brand, db)
    if brand.status == BrandStatus.pending_subscription:
        raise HTTPException(
            403,
            "اشتراكك قيد المراجعة — بعد ما الإدمن يأكد تحويلك هيتفعل حساب صاحب البراند",
        )
    if brand.status == BrandStatus.suspended:
        raise HTTPException(
            403,
            "انتهى اشتراك البراند — تواصل مع الإدمن للتجديد",
        )
    if brand.status != BrandStatus.active:
        raise HTTPException(403, "حساب البراند غير مفعّل")
    return brand
