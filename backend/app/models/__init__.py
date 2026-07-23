import enum
from datetime import datetime, date, time
from typing import Optional

from sqlalchemy import (
    String,
    Text,
    Float,
    Integer,
    Boolean,
    DateTime,
    Date,
    Time,
    ForeignKey,
    Enum,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class UserRole(str, enum.Enum):
    student = "student"
    brand_owner = "brand_owner"
    regular = "regular"
    admin = "admin"


class BrandStatus(str, enum.Enum):
    pending_subscription = "pending_subscription"
    active = "active"
    rejected = "rejected"
    suspended = "suspended"


class WorkshopMode(str, enum.Enum):
    online = "online"
    in_person = "in_person"


class PaymentMethod(str, enum.Enum):
    vodafone_cash = "vodafone_cash"
    instapay = "instapay"
    fawry = "fawry"
    card = "card"
    cod = "cod"


class OrderStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    cancelled = "cancelled"
    shipped = "shipped"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    full_name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    role: Mapped[UserRole] = mapped_column(Enum(UserRole, native_enum=False), default=UserRole.regular)
    university_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    student_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    fcm_token: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


    brand: Mapped[Optional["Brand"]] = relationship(back_populates="owner", uselist=False)
    cart_items: Mapped[list["CartItem"]] = relationship(back_populates="user")
    wishlist_items: Mapped[list["WishlistItem"]] = relationship(back_populates="user")
    orders: Mapped[list["Order"]] = relationship(back_populates="user")
    notifications: Mapped[list["Notification"]] = relationship(back_populates="user")
    following: Mapped[list["BrandFollower"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    profile_visits: Mapped[list["BrandProfileVisit"]] = relationship(back_populates="user", cascade="all, delete-orphan")

class Brand(Base):
    __tablename__ = "brands"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True)
    name: Mapped[str] = mapped_column(String(200))
    slug: Mapped[str] = mapped_column(String(220), unique=True, index=True)
    category: Mapped[str] = mapped_column(String(100))
    logo_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    cover_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    about: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    location: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)
    rating: Mapped[float] = mapped_column(Float, default=4.5)
    review_count: Mapped[int] = mapped_column(Integer, default=0)
    brand_code: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    vodafone_cash: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    instapay_number: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    is_verified: Mapped[bool] = mapped_column(Boolean, default=False, server_default="0")
    offers_shipping: Mapped[bool] = mapped_column(Boolean, default=False)
    shipping_fee_egp: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[BrandStatus] = mapped_column(
        Enum(BrandStatus, native_enum=False), default=BrandStatus.pending_subscription
    )
    subscription_fee_egp: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    subscription_payment_method: Mapped[Optional[PaymentMethod]] = mapped_column(
        Enum(PaymentMethod, native_enum=False), nullable=True
    )
    subscription_paid_to: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    subscription_payment_proof_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    subscription_transfer_number: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    subscription_note: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    activated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    subscription_expires_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    subscription_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    subscription_kind: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)  # free | paid
    subscription_plan: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    owner: Mapped["User"] = relationship(back_populates="brand")
    products: Mapped[list["Product"]] = relationship(back_populates="brand", cascade="all, delete-orphan")
    promo_codes: Mapped[list["PromoCode"]] = relationship(back_populates="brand", cascade="all, delete-orphan")
    followers: Mapped[list["BrandFollower"]] = relationship(back_populates="brand", cascade="all, delete-orphan")
    visits: Mapped[list["BrandProfileVisit"]] = relationship(back_populates="brand", cascade="all, delete-orphan")

class PlatformSettings(Base):
    """Singleton row (id=1) for admin subscription payment details."""

    __tablename__ = "platform_settings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    brand_subscription_fee_egp: Mapped[float] = mapped_column(Float, default=299.0)
    pro_monthly_egp: Mapped[float] = mapped_column(Float, default=50.0)
    pro_monthly_base_egp: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pro_monthly_badge: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    pro_quarterly_egp: Mapped[float] = mapped_column(Float, default=135.0)
    pro_quarterly_base_egp: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pro_quarterly_badge: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    pro_yearly_egp: Mapped[float] = mapped_column(Float, default=500.0)
    pro_yearly_base_egp: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pro_yearly_badge: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    premium_monthly_egp: Mapped[float] = mapped_column(Float, default=100.0)
    premium_monthly_base_egp: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    premium_monthly_badge: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    premium_quarterly_egp: Mapped[float] = mapped_column(Float, default=270.0)
    premium_quarterly_base_egp: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    premium_quarterly_badge: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)

    premium_yearly_egp: Mapped[float] = mapped_column(Float, default=1000.0)
    premium_yearly_base_egp: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    premium_yearly_badge: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    admin_vodafone_cash: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    admin_instapay: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)

    is_free_trial_active: Mapped[bool] = mapped_column(Boolean, default=True)
    free_trial_days: Mapped[int] = mapped_column(Integer, default=60)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    brand_id: Mapped[int] = mapped_column(ForeignKey("brands.id"), index=True)
    name: Mapped[str] = mapped_column(String(200))
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    price_egp: Mapped[float] = mapped_column(Float)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    category: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    rating: Mapped[float] = mapped_column(Float, default=4.5)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    brand: Mapped["Brand"] = relationship(back_populates="products")


class WishlistItem(Base):
    __tablename__ = "wishlists"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_wishlist"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="wishlist_items")
    product: Mapped["Product"] = relationship()


class CartItem(Base):
    __tablename__ = "cart_items"
    __table_args__ = (UniqueConstraint("user_id", "product_id", name="uq_cart"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"), index=True)
    quantity: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship(back_populates="cart_items")
    product: Mapped["Product"] = relationship()


class Order(Base):
    __tablename__ = "orders"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    brand_id: Mapped[Optional[int]] = mapped_column(ForeignKey("brands.id"), nullable=True, index=True)
    promo_code_id: Mapped[Optional[int]] = mapped_column(ForeignKey("promo_codes.id"), nullable=True)
    status: Mapped[OrderStatus] = mapped_column(
        Enum(OrderStatus, native_enum=False), default=OrderStatus.pending
    )
    payment_method: Mapped[PaymentMethod] = mapped_column(Enum(PaymentMethod, native_enum=False))
    payment_destination: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    buyer_note: Mapped[Optional[str]] = mapped_column(String(250), nullable=True)
    payment_proof_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    buyer_rating: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    buyer_review: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    subtotal_egp: Mapped[float] = mapped_column(Float)
    discount_amount_egp: Mapped[float] = mapped_column(Float, default=0.0)
    shipping_fee_egp: Mapped[float] = mapped_column(Float)
    total_egp: Mapped[float] = mapped_column(Float)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    confirmed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    user: Mapped["User"] = relationship(back_populates="orders")
    items: Mapped[list["OrderItem"]] = relationship(back_populates="order", cascade="all, delete-orphan")
    promo_code: Mapped[Optional["PromoCode"]] = relationship(back_populates="orders")


class PromoCode(Base):
    __tablename__ = "promo_codes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    brand_id: Mapped[Optional[int]] = mapped_column(ForeignKey("brands.id"), index=True, nullable=True)
    code: Mapped[str] = mapped_column(String(50), unique=True, index=True)
    discount_percent: Mapped[float] = mapped_column(Float)
    max_uses: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    used_count: Mapped[int] = mapped_column(Integer, default=0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    brand: Mapped[Optional["Brand"]] = relationship(back_populates="promo_codes")
    orders: Mapped[list["Order"]] = relationship(back_populates="promo_code")


class OrderItem(Base):
    __tablename__ = "order_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    order_id: Mapped[int] = mapped_column(ForeignKey("orders.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    product_name: Mapped[str] = mapped_column(String(200))
    unit_price_egp: Mapped[float] = mapped_column(Float)
    quantity: Mapped[int] = mapped_column(Integer)

    order: Mapped["Order"] = relationship(back_populates="items")


class Workshop(Base):
    __tablename__ = "workshops"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title: Mapped[str] = mapped_column(String(250))
    instructor: Mapped[str] = mapped_column(String(200))
    mode: Mapped[WorkshopMode] = mapped_column(Enum(WorkshopMode, native_enum=False))
    event_date: Mapped[date] = mapped_column(Date)
    duration: Mapped[str] = mapped_column(String(100))
    price_egp: Mapped[float] = mapped_column(Float)
    cover_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    bookings: Mapped[list["WorkshopBooking"]] = relationship(back_populates="workshop")


class WorkshopBooking(Base):
    __tablename__ = "workshop_bookings"
    __table_args__ = (UniqueConstraint("user_id", "workshop_id", name="uq_workshop_booking"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    workshop_id: Mapped[int] = mapped_column(ForeignKey("workshops.id"), index=True)
    payment_method: Mapped[Optional[PaymentMethod]] = mapped_column(
        Enum(PaymentMethod, native_enum=False), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    user: Mapped["User"] = relationship()
    workshop: Mapped["Workshop"] = relationship(back_populates="bookings")


class Bazaar(Base):
    __tablename__ = "bazaars"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(250))
    university: Mapped[str] = mapped_column(String(200))
    location: Mapped[str] = mapped_column(String(250))
    event_date: Mapped[date] = mapped_column(Date)
    event_time: Mapped[Optional[time]] = mapped_column(Time, nullable=True)
    vendor_count: Mapped[int] = mapped_column(Integer, default=0)
    cover_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    registrations: Mapped[list["BazaarRegistration"]] = relationship(back_populates="bazaar")


class BazaarRegistration(Base):
    __tablename__ = "bazaar_registrations"
    __table_args__ = (UniqueConstraint("user_id", "bazaar_id", name="uq_bazaar_reg"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    bazaar_id: Mapped[int] = mapped_column(ForeignKey("bazaars.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship()
    bazaar: Mapped["Bazaar"] = relationship(back_populates="registrations")


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    title: Mapped[str] = mapped_column(String(250))
    body: Mapped[str] = mapped_column(Text)
    type: Mapped[str] = mapped_column(String(50), default="update")
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[Optional["User"]] = relationship(back_populates="notifications")


class PasswordResetToken(Base):
    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    code_hash: Mapped[str] = mapped_column(String(255))
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    used_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped["User"] = relationship()


class BrandFollower(Base):
    __tablename__ = "brand_followers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    brand_id: Mapped[int] = mapped_column(ForeignKey("brands.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    __table_args__ = (UniqueConstraint("user_id", "brand_id", name="uix_user_brand_follower"),)

    user: Mapped["User"] = relationship(back_populates="following")
    brand: Mapped["Brand"] = relationship(back_populates="followers")


class BrandProfileVisit(Base):
    __tablename__ = "brand_profile_visits"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    brand_id: Mapped[int] = mapped_column(ForeignKey("brands.id"))
    user_id: Mapped[Optional[int]] = mapped_column(ForeignKey("users.id"), nullable=True)
    visited_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[Optional["User"]] = relationship(back_populates="profile_visits")
    brand: Mapped["Brand"] = relationship(back_populates="visits")
