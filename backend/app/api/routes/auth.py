import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy.sql import func

from app.core.config import get_settings
from app.core.database import get_db
from app.core.deps import get_current_user
from app.core.security import (
    hash_password,
    verify_password,
    create_access_token,
    is_university_email,
)
from app.models import User, Brand, UserRole, BrandStatus, PaymentMethod, PasswordResetToken
from app.schemas import (
    RegisterStudent,
    RegisterRegular,
    RegisterBrandOwner,
    LoginRequest,
    ForgotPasswordRequest,
    ForgotPasswordOut,
    ResetPasswordRequest,
    ChangePasswordRequest,
    TokenOut,
    UserOut,
    BrandOut,
    BrandCreatedOut,
    FirebaseLoginRequest,
)
from app.services.firebase import verify_firebase_id_token
from app.services.brand_id import generate_brand_code, brand_public_url
from app.api.routes.admin import get_or_create_platform_settings, admin_pay_destination, get_subscription_fee

router = APIRouter(prefix="/auth", tags=["auth"])
settings = get_settings()

UNI_EMAIL_ERROR = "يجب استخدام بريد جامعي موثّق (مثل @students.cu.edu.eg أو أي بريد ينتهي بـ .edu.eg)"
RESET_CODE_TTL_MINUTES = 15


def require_university_email(email: str) -> str:
    email = email.strip().lower()
    # Allow configured admin email even if domain rules change later
    if email == settings.ADMIN_EMAIL.lower():
        return email
    if not is_university_email(email):
        raise HTTPException(400, UNI_EMAIL_ERROR)
    return email


@router.post("/register/student", response_model=TokenOut)
def register_student(payload: RegisterStudent, db: Session = Depends(get_db)):
    email = require_university_email(payload.email)
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(400, "البريد مستخدم بالفعل")
    user = User(
        full_name=payload.full_name,
        email=email,
        password_hash=hash_password(payload.password),
        role=UserRole.student,
        university_name=payload.university_name,
        student_id=payload.student_id,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(str(user.id))
    return TokenOut(access_token=token)


@router.post("/register/regular", response_model=TokenOut)
def register_regular(payload: RegisterRegular, db: Session = Depends(get_db)):
    email = require_university_email(payload.email)
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(400, "البريد مستخدم بالفعل")
    user = User(
        full_name=payload.full_name,
        email=email,
        phone=payload.phone,
        password_hash=hash_password(payload.password),
        role=UserRole.regular,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return TokenOut(access_token=create_access_token(str(user.id)))


@router.post("/register/brand-owner", response_model=BrandCreatedOut)
def register_brand_owner(payload: RegisterBrandOwner, db: Session = Depends(get_db)):
    email = require_university_email(payload.email)
    if db.query(User).filter(User.email == email).first():
        raise HTTPException(400, "البريد مستخدم بالفعل")

    brand_code, slug = generate_brand_code(payload.brand_name)
    # ensure unique slug
    base_slug = slug
    i = 1
    while db.query(Brand).filter(Brand.slug == slug).first():
        slug = f"{base_slug}-{i}"
        i += 1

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

    user = User(
        full_name=payload.full_name,
        email=email,
        password_hash=hash_password(payload.password),
        role=UserRole.brand_owner,
        university_name=payload.university_name,
        student_id=payload.student_id,
    )
    db.add(user)
    db.flush()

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
        contact_email=email,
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
    db.refresh(user)
    db.refresh(brand)

    token = create_access_token(str(user.id))
    page_url = brand_public_url(brand.slug)
    return BrandCreatedOut(
        user=UserOut.model_validate(user),
        brand=BrandOut.model_validate(brand),
        access_token=token,
        qr_url=f"/api/brands/{brand.slug}/qr",
        brand_page_url=page_url,
    )


@router.post("/login", response_model=TokenOut)
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    email = require_university_email(payload.email)
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "بيانات الدخول غير صحيحة")
    return TokenOut(access_token=create_access_token(str(user.id)))


@router.post("/login/form", response_model=TokenOut)
def login_form(
    form: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db),
):
    email = require_university_email(form.username)
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(form.password, user.password_hash):
        raise HTTPException(401, "بيانات الدخول غير صحيحة")
    return TokenOut(access_token=create_access_token(str(user.id)))


@router.post("/firebase-login", response_model=TokenOut)
def firebase_login(payload: FirebaseLoginRequest, db: Session = Depends(get_db)):
    decoded = verify_firebase_id_token(payload.id_token)
    if not decoded:
        raise HTTPException(401, "توكن Google/Firebase غير صالح أو انتهت صلاحيته")

    email = decoded.get("email", "").strip().lower()
    name = decoded.get("name") or (email.split("@")[0] if "@" in email else "طالب Google")

    if not email:
        raise HTTPException(400, "لم يتم العثور على بريد إلكتروني في حساب Google")

    # Strict restriction: Must be a university email (.edu.eg) or Admin email
    if email != settings.ADMIN_EMAIL.lower() and not is_university_email(email):
        raise HTTPException(
            400,
            "عذراً! يجب استخدام حساب Google مسجل بالبريد الجامعي الموثّق فقط (مثل @students.cu.edu.eg أو أي بريد ينتهي بـ .edu.eg)",
        )

    user = db.query(User).filter(User.email == email).first()
    if not user:
        role = UserRole.admin if email == settings.ADMIN_EMAIL.lower() else UserRole.student
        user = User(
            full_name=name,
            email=email,
            password_hash=hash_password(secrets.token_hex(16)),
            role=role,
            fcm_token=payload.fcm_token,
        )
        db.add(user)
        db.commit()
        db.refresh(user)
    elif payload.fcm_token:
        user.fcm_token = payload.fcm_token
        db.commit()

    return TokenOut(access_token=create_access_token(str(user.id)))





def _hash_reset_code(code: str) -> str:
    raw = f"{settings.SECRET_KEY}:{code.strip()}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()


@router.post("/forgot-password", response_model=ForgotPasswordOut)
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """Send/create a reset code. Without SMTP the code is returned so the user can reset."""
    generic = ForgotPasswordOut(
        message="إذا كان البريد مسجّلاً، استخدم كود التحقق لتعيين كلمة مرور جديدة خلال 15 دقيقة.",
        expires_in_minutes=RESET_CODE_TTL_MINUTES,
    )
    try:
        email = require_university_email(payload.email)
    except HTTPException:
        return generic

    user = db.query(User).filter(User.email == email).first()
    if not user:
        return generic

    # Invalidate previous unused codes for this user
    now = datetime.now(timezone.utc)
    pending = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        )
        .all()
    )
    for row in pending:
        row.used_at = now

    code = f"{secrets.randbelow(1_000_000):06d}"
    token = PasswordResetToken(
        user_id=user.id,
        code_hash=_hash_reset_code(code),
        expires_at=now + timedelta(minutes=RESET_CODE_TTL_MINUTES),
    )
    db.add(token)
    db.commit()

    # No SMTP configured yet — return the code so reset works end-to-end.
    # When email delivery is added, stop exposing reset_code in production.
    return ForgotPasswordOut(
        message="تم إنشاء كود التحقق. أدخله مع كلمة المرور الجديدة.",
        reset_code=code,
        expires_in_minutes=RESET_CODE_TTL_MINUTES,
    )


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    email = require_university_email(payload.email)
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(400, "كود التحقق غير صحيح أو منتهي")

    now = datetime.now(timezone.utc)
    code_hash = _hash_reset_code(payload.code)
    token = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.code_hash == code_hash,
            PasswordResetToken.used_at.is_(None),
        )
        .order_by(PasswordResetToken.id.desc())
        .first()
    )
    if not token:
        raise HTTPException(400, "كود التحقق غير صحيح أو منتهي")

    expires = token.expires_at
    if expires.tzinfo is None:
        expires = expires.replace(tzinfo=timezone.utc)
    if expires < now:
        raise HTTPException(400, "كود التحقق منتهي الصلاحية — اطلب كوداً جديداً")

    user.password_hash = hash_password(payload.new_password)
    token.used_at = now
    # Invalidate any other pending codes
    others = (
        db.query(PasswordResetToken)
        .filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
            PasswordResetToken.id != token.id,
        )
        .all()
    )
    for row in others:
        row.used_at = now

    db.commit()
    return {"message": "تم تعيين كلمة المرور الجديدة بنجاح. يمكنك تسجيل الدخول الآن."}


@router.patch("/change-password")
def change_password(payload: ChangePasswordRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(400, "كلمة المرور الحالية غير صحيحة")
    
    user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "تم تغيير كلمة المرور بنجاح"}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user
