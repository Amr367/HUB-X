from datetime import date, time, datetime
from typing import Optional, List

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models import UserRole, WorkshopMode, PaymentMethod, OrderStatus, BrandStatus


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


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
    subscription_payment_method: PaymentMethod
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
        if v not in (PaymentMethod.vodafone_cash, PaymentMethod.instapay):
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
    subscription_paid_to: Optional[str] = None
    subscription_note: Optional[str] = None
    activated_at: Optional[datetime] = None
    subscription_expires_at: Optional[datetime] = None
    subscription_days: Optional[int] = None
    subscription_kind: Optional[str] = None  # free | paid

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


class BuyNowRequest(BaseModel):
    product_id: int
    quantity: int = Field(ge=1, le=50)
    payment_method: PaymentMethod
    buyer_note: Optional[str] = Field(default=None, max_length=250)
    payment_proof_url: Optional[str] = Field(default=None, max_length=500)
    sender_phone: Optional[str] = Field(default=None, max_length=30)


class RateOrderRequest(BaseModel):
    rating: int = Field(ge=1, le=5)
    review: Optional[str] = Field(default=None, max_length=500)


class BookWorkshopRequest(BaseModel):
    payment_method: PaymentMethod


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
    admin_vodafone_cash: Optional[str] = None
    admin_instapay: Optional[str] = None

    class Config:
        from_attributes = True


class PlatformSettingsUpdate(BaseModel):
    brand_subscription_fee_egp: Optional[float] = Field(default=None, ge=0)
    admin_vodafone_cash: Optional[str] = None
    admin_instapay: Optional[str] = None


class SubscribeBrandRequest(BaseModel):
    brand_name: str = Field(min_length=2, max_length=200)
    brand_category: str = Field(min_length=2)
    university_name: str = Field(min_length=2)
    student_id: str = Field(min_length=2)
    logo_url: Optional[str] = None
    about: Optional[str] = None
    location: Optional[str] = None
    subscription_payment_method: PaymentMethod
    subscription_note: Optional[str] = Field(default=None, max_length=250)

    @field_validator("subscription_payment_method")
    @classmethod
    def wallet_only_sub(cls, v):
        if v not in (PaymentMethod.vodafone_cash, PaymentMethod.instapay):
            raise ValueError("ادفع للإدمن بفودافون كاش أو إنستا باي فقط")
        return v


class BrandSubscriptionOut(BaseModel):
    brand: BrandOut
    owner_name: str
    owner_email: EmailStr
    university_name: Optional[str] = None
    student_id: Optional[str] = None
