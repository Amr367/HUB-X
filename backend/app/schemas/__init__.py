from datetime import date, time, datetime
from typing import Optional, List

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models import UserRole, WorkshopMode, PaymentMethod, OrderStatus, BrandStatus


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


class FirebaseLoginRequest(BaseModel):
    id_token: str
    fcm_token: Optional[str] = None



class UserOut(BaseModel):
    id: int
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    role: UserRole
    university_name: Optional[str] = None
    student_id: Optional[str] = None

    class Config:
        from_attributes = True


class AdminUserCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: UserRole = UserRole.admin
    phone: Optional[str] = None
    university_name: Optional[str] = None
    student_id: Optional[str] = None


class AdminUserUpdate(BaseModel):

    full_name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    role: Optional[UserRole] = None
    university_name: Optional[str] = None
    student_id: Optional[str] = None
    new_password: Optional[str] = Field(default=None, min_length=8, max_length=128)


class AdminUserOut(UserOut):
    brand_name: Optional[str] = None
    brand_status: Optional[str] = None
    created_at: Optional[datetime] = None


class RegisterStudent(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    university_name: Optional[str] = None
    student_id: Optional[str] = None


class RegisterRegular(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    phone: Optional[str] = None


class RegisterBrandOwner(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    email: EmailStr  # university email
    password: str = Field(min_length=8, max_length=128)
    password_confirm: str
    university_name: str = Field(min_length=2)
    student_id: str = Field(min_length=2)
    brand_name: str = Field(min_length=2, max_length=200)
    brand_category: str = Field(min_length=2)
    logo_url: Optional[str] = None
    about: Optional[str] = None
    location: Optional[str] = None
    # دفع رسوم الاشتراك للإدمن
    subscription_plan: str = Field(default="pro_monthly")
    subscription_payment_method: Optional[PaymentMethod] = None
    subscription_payment_proof_url: Optional[str] = Field(default=None, max_length=500)
    subscription_transfer_number: Optional[str] = Field(default=None, max_length=50)
    subscription_note: Optional[str] = Field(default=None, max_length=250)

    @field_validator("password_confirm")
    @classmethod
    def passwords_match(cls, v, info):
        if "password" in info.data and v != info.data["password"]:
            raise ValueError("كلمتا المرور غير متطابقتين")
        return v

    @field_validator("subscription_payment_method")
    @classmethod
    def wallet_only(cls, v):
        if v is not None and v not in (PaymentMethod.vodafone_cash, PaymentMethod.instapay):
            raise ValueError("ادفع للإدمن بفودافون كاش أو إنستا باي فقط")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ForgotPasswordOut(BaseModel):
    message: str
    reset_code: Optional[str] = None
    expires_in_minutes: int = 15


class ResetPasswordRequest(BaseModel):
    email: EmailStr
    code: str = Field(min_length=4, max_length=12)
    new_password: str = Field(min_length=8, max_length=128)
    new_password_confirm: str

    @field_validator("new_password_confirm")
    @classmethod
    def passwords_match(cls, v, info):
        if "new_password" in info.data and v != info.data["new_password"]:
            raise ValueError("كلمتا المرور غير متطابقتين")
        return v

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(min_length=8, max_length=128)
    new_password_confirm: str

    @field_validator("new_password_confirm")
    @classmethod
    def passwords_match(cls, v, info):
        if "new_password" in info.data and v != info.data["new_password"]:
            raise ValueError("كلمتا المرور غير متطابقتين")
        return v


class BrandOut(BaseModel):
    id: int
    name: str
    slug: str
    category: str
    logo_url: Optional[str] = None
    cover_url: Optional[str] = None
    about: Optional[str] = None
    location: Optional[str] = None
    rating: float
    review_count: int
    brand_code: str
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    vodafone_cash: Optional[str] = None
    instapay_number: Optional[str] = None
    offers_shipping: bool = False
    shipping_fee_egp: float = 0.0
    status: BrandStatus = BrandStatus.pending_subscription
    subscription_fee_egp: Optional[float] = None
    subscription_payment_method: Optional[PaymentMethod] = None
    subscription_payment_proof_url: Optional[str] = None
    subscription_transfer_number: Optional[str] = Field(default=None, max_length=50)
    subscription_paid_to: Optional[str] = None
    subscription_note: Optional[str] = None
    activated_at: Optional[datetime] = None
    subscription_expires_at: Optional[datetime] = None
    subscription_days: Optional[int] = None
    subscription_kind: Optional[str] = None  # free | paid
    subscription_plan: Optional[str] = None

    class Config:
        from_attributes = True


class ActivateBrandRequest(BaseModel):
    """Admin: activate or renew with a duration."""

    days: int = Field(default=30, ge=1, le=3650)
    kind: str = Field(default="paid", pattern="^(free|paid)$")
    extend: bool = False  # if True and still active, stack days on current expiry


class BrandUpdate(BaseModel):
    logo_url: Optional[str] = None
    cover_url: Optional[str] = None
    about: Optional[str] = None
    location: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    vodafone_cash: Optional[str] = None
    instapay_number: Optional[str] = None
    offers_shipping: Optional[bool] = None
    shipping_fee_egp: Optional[float] = Field(default=None, ge=0)



class BrandCreatedOut(BaseModel):
    user: UserOut
    brand: BrandOut
    access_token: str
    qr_url: str
    brand_page_url: str


class ProductOut(BaseModel):
    id: int
    brand_id: int
    name: str
    description: Optional[str] = None
    price_egp: float
    image_url: Optional[str] = None
    category: Optional[str] = None
    rating: float
    brand_name: Optional[str] = None
    brand_slug: Optional[str] = None
    vodafone_cash: Optional[str] = None
    instapay_number: Optional[str] = None
    offers_shipping: bool = False
    shipping_fee_egp: float = 0.0

    class Config:
        from_attributes = True


class ProductCreate(BaseModel):
    name: str
    description: Optional[str] = None
    price_egp: float
    image_url: Optional[str] = None
    category: Optional[str] = None


class CartItemOut(BaseModel):
    id: int
    product_id: int
    quantity: int
    product: ProductOut


class CartOut(BaseModel):
    items: List[CartItemOut]
    subtotal_egp: float
    discount_amount_egp: float = 0.0
    shipping_fee_egp: float
    total_egp: float


class CartUpdate(BaseModel):
    product_id: int
    quantity: int = Field(ge=0)


class OrderItemOut(BaseModel):
    product_id: int
    product_name: str
    unit_price_egp: float
    quantity: int

    class Config:
        from_attributes = True


class OrderOut(BaseModel):
    id: int
    status: OrderStatus
    payment_method: PaymentMethod
    brand_id: Optional[int] = None
    payment_destination: Optional[str] = None
    buyer_note: Optional[str] = None
    payment_proof_url: Optional[str] = None
    buyer_rating: Optional[int] = None
    buyer_review: Optional[str] = None
    buyer_name: Optional[str] = None
    buyer_email: Optional[str] = None
    subtotal_egp: float
    discount_amount_egp: float = 0.0
    shipping_fee_egp: float
    total_egp: float
    created_at: datetime
    confirmed_at: Optional[datetime] = None
    items: List[OrderItemOut]

    class Config:
        from_attributes = True


class CheckoutRequest(BaseModel):
    payment_method: PaymentMethod
    buyer_note: Optional[str] = Field(default=None, max_length=250)
    payment_proof_url: Optional[str] = Field(default=None, max_length=500)
    sender_phone: Optional[str] = Field(default=None, max_length=30)
    promo_code: Optional[str] = Field(default=None, max_length=50)


class BuyNowRequest(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=50)
    payment_method: PaymentMethod
    buyer_note: Optional[str] = Field(default=None, max_length=250)
    payment_proof_url: Optional[str] = Field(default=None, max_length=500)
    sender_phone: Optional[str] = Field(default=None, max_length=30)
    promo_code: Optional[str] = Field(default=None, max_length=50)


class RateOrderRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    review: Optional[str] = Field(default=None, max_length=500)


class BookWorkshopRequest(BaseModel):
    payment_method: PaymentMethod


class WorkshopCreate(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    instructor: str = Field(min_length=2, max_length=200)
    mode: WorkshopMode = WorkshopMode.online
    event_date: date
    duration: str = Field(min_length=1, max_length=100)
    price_egp: float = Field(ge=0)
    cover_url: Optional[str] = None
    description: Optional[str] = None


class WorkshopUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    instructor: Optional[str] = Field(default=None, min_length=2, max_length=200)
    mode: Optional[WorkshopMode] = None
    event_date: Optional[date] = None
    duration: Optional[str] = Field(default=None, min_length=1, max_length=100)
    price_egp: Optional[float] = Field(default=None, ge=0)
    cover_url: Optional[str] = None
    description: Optional[str] = None


class WorkshopOut(BaseModel):
    id: int
    title: str
    instructor: str
    mode: WorkshopMode
    event_date: date
    duration: str
    price_egp: float
    cover_url: Optional[str] = None
    description: Optional[str] = None
    is_booked: bool = False

    class Config:
        from_attributes = True


class BazaarCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    university: str = Field(min_length=2, max_length=200)
    location: str = Field(min_length=2, max_length=200)
    event_date: date
    event_time: Optional[time] = None
    vendor_count: int = Field(default=0, ge=0)
    cover_url: Optional[str] = None
    description: Optional[str] = None


class BazaarUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=200)
    university: Optional[str] = Field(default=None, min_length=2, max_length=200)
    location: Optional[str] = Field(default=None, min_length=2, max_length=200)
    event_date: Optional[date] = None
    event_time: Optional[time] = None
    vendor_count: Optional[int] = Field(default=None, ge=0)
    cover_url: Optional[str] = None
    description: Optional[str] = None


class BazaarOut(BaseModel):
    id: int
    name: str
    university: str
    location: str
    event_date: date
    event_time: Optional[time] = None
    vendor_count: int
    cover_url: Optional[str] = None
    description: Optional[str] = None
    is_registered: bool = False

    class Config:
        from_attributes = True



class NotificationOut(BaseModel):
    id: int
    title: str
    body: str
    type: str
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


class UploadOut(BaseModel):
    url: str


class CategoryOut(BaseModel):
    id: str
    name_ar: str
    icon: str

class PlatformSettingsOut(BaseModel):
    brand_subscription_fee_egp: float
    pro_monthly_egp: float
    pro_monthly_base_egp: Optional[float] = None
    pro_monthly_badge: Optional[str] = None
    pro_quarterly_egp: float
    pro_quarterly_base_egp: Optional[float] = None
    pro_quarterly_badge: Optional[str] = None
    pro_yearly_egp: float
    pro_yearly_base_egp: Optional[float] = None
    pro_yearly_badge: Optional[str] = None
    premium_monthly_egp: float
    premium_monthly_base_egp: Optional[float] = None
    premium_monthly_badge: Optional[str] = None
    premium_quarterly_egp: float
    premium_quarterly_base_egp: Optional[float] = None
    premium_quarterly_badge: Optional[str] = None
    premium_yearly_egp: float
    premium_yearly_base_egp: Optional[float] = None
    premium_yearly_badge: Optional[str] = None
    admin_vodafone_cash: Optional[str] = None
    admin_instapay: Optional[str] = None
    is_free_trial_active: bool
    free_trial_days: int

    class Config:
        from_attributes = True


class PlatformSettingsUpdate(BaseModel):
    brand_subscription_fee_egp: Optional[float] = Field(default=None, ge=0)
    pro_monthly_egp: Optional[float] = Field(default=None, ge=0)
    pro_monthly_base_egp: Optional[float] = Field(default=None, ge=0)
    pro_monthly_badge: Optional[str] = Field(default=None, max_length=50)
    pro_quarterly_egp: Optional[float] = Field(default=None, ge=0)
    pro_quarterly_base_egp: Optional[float] = Field(default=None, ge=0)
    pro_quarterly_badge: Optional[str] = Field(default=None, max_length=50)
    pro_yearly_egp: Optional[float] = Field(default=None, ge=0)
    pro_yearly_base_egp: Optional[float] = Field(default=None, ge=0)
    pro_yearly_badge: Optional[str] = Field(default=None, max_length=50)
    premium_monthly_egp: Optional[float] = Field(default=None, ge=0)
    premium_monthly_base_egp: Optional[float] = Field(default=None, ge=0)
    premium_monthly_badge: Optional[str] = Field(default=None, max_length=50)
    premium_quarterly_egp: Optional[float] = Field(default=None, ge=0)
    premium_quarterly_base_egp: Optional[float] = Field(default=None, ge=0)
    premium_quarterly_badge: Optional[str] = Field(default=None, max_length=50)
    premium_yearly_egp: Optional[float] = Field(default=None, ge=0)
    premium_yearly_base_egp: Optional[float] = Field(default=None, ge=0)
    premium_yearly_badge: Optional[str] = Field(default=None, max_length=50)
    admin_vodafone_cash: Optional[str] = Field(default=None, max_length=30)
    admin_instapay: Optional[str] = Field(default=None, max_length=80)
    is_free_trial_active: Optional[bool] = None
    free_trial_days: Optional[int] = Field(default=None, ge=1)


class SubscribeBrandRequest(BaseModel):
    brand_name: str = Field(min_length=2, max_length=200)
    brand_category: str = Field(min_length=2)
    university_name: str = Field(min_length=2)
    student_id: str = Field(min_length=2)
    logo_url: Optional[str] = None
    about: Optional[str] = None
    location: Optional[str] = None
    subscription_plan: str = Field(default="pro_monthly")
    subscription_payment_method: Optional[PaymentMethod] = None
    subscription_payment_proof_url: Optional[str] = Field(default=None, max_length=500)
    subscription_transfer_number: Optional[str] = Field(default=None, max_length=50)
    subscription_note: Optional[str] = Field(default=None, max_length=250)

    @field_validator("subscription_payment_method")
    @classmethod
    def wallet_only_sub(cls, v):
        if v is not None and v not in (PaymentMethod.vodafone_cash, PaymentMethod.instapay):
            raise ValueError("ادفع للإدمن بفودافون كاش أو إنستا باي فقط")
        return v


class RegisteredStudentOut(BaseModel):
    user_id: int
    full_name: str
    email: str
    phone: Optional[str] = None
    university_name: Optional[str] = None
    student_id: Optional[str] = None
    registered_at: datetime
    payment_method: Optional[str] = None

    class Config:
        from_attributes = True


class BrandSubscriptionOut(BaseModel):

    brand: BrandOut
    owner_name: str
    owner_email: EmailStr
    university_name: Optional[str] = None
    student_id: Optional[str] = None


class PromoCodeCreate(BaseModel):
    code: str = Field(min_length=2, max_length=50)
    discount_percent: float = Field(gt=0, le=100)
    max_uses: Optional[int] = Field(default=None, ge=1)
    is_active: bool = True

class PromoCodeUpdate(BaseModel):
    code: Optional[str] = Field(default=None, min_length=2, max_length=50)
    discount_percent: Optional[float] = Field(default=None, gt=0, le=100)
    max_uses: Optional[int] = Field(default=None, ge=1)
    is_active: Optional[bool] = None

class PromoCodeOut(BaseModel):
    id: int
    brand_id: Optional[int] = None
    code: str
    discount_percent: float
    max_uses: Optional[int] = None
    used_count: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True
