from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.models import PromoCode
from app.schemas import PromoCodeOut

router = APIRouter(prefix="/promo-codes", tags=["promo-codes"])

@router.get("/validate", response_model=PromoCodeOut)
def validate_promo_code(code: str, db: Session = Depends(get_db)):
    code = code.strip().upper()
    promo = db.query(PromoCode).filter(PromoCode.code == code).first()
    
    if not promo:
        raise HTTPException(404, "كود الخصم غير صحيح")
        
    if not promo.is_active:
        raise HTTPException(400, "كود الخصم غير مفعل")
        
    if promo.max_uses is not None and promo.used_count >= promo.max_uses:
        raise HTTPException(400, "انتهى الحد الأقصى لاستخدام كود الخصم")
        
    return promo
