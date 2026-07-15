"""Seed demo data for X-Hub."""
from datetime import date, time, timedelta

from sqlalchemy.orm import Session

from app.core.database import SessionLocal, engine, Base
from app.core.security import hash_password
from app.models import (
    User,
    Brand,
    Product,
    Workshop,
    WorkshopMode,
    Bazaar,
    Notification,
    UserRole,
    BrandStatus,
    PlatformSettings,
)
from app.core.config import get_settings
from app.services.brand_id import generate_brand_code


PLACEHOLDER = {
    "glow": "https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600&q=80",
    "fashion": "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=600&q=80",
    "shoes": "https://images.unsplash.com/photo-1549298916-b41d501d3772?w=600&q=80",
    "bag": "https://images.unsplash.com/photo-1584917865442-de89df76afd3?w=600&q=80",
    "food": "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=600&q=80",
    "cover": "https://images.unsplash.com/photo-1441984904996-e0b6ba687e04?w=1200&q=80",
    "workshop": "https://images.unsplash.com/photo-1552664730-d307ca884978?w=800&q=80",
    "bazaar": "https://images.unsplash.com/photo-1555529669-e69e7aa0ba9a?w=800&q=80",
    "logo1": "https://api.dicebear.com/7.x/shapes/svg?seed=GlowLab&backgroundColor=6c5ce7",
    "logo2": "https://api.dicebear.com/7.x/shapes/svg?seed=CairoThreads&backgroundColor=e84393",
    "logo3": "https://api.dicebear.com/7.x/shapes/svg?seed=StepUp&backgroundColor=a29bfe",
}


def seed():
    db: Session = SessionLocal()
    settings = get_settings()
    try:
        if db.query(User).first():
            # Ensure admin + platform settings + active brands even on existing DB
            if not db.query(User).filter(User.email == settings.ADMIN_EMAIL.lower()).first():
                db.add(
                    User(
                        full_name="مسؤول X-Hub",
                        email=settings.ADMIN_EMAIL.lower(),
                        password_hash=hash_password("password123"),
                        role=UserRole.admin,
                        university_name="X-Hub",
                    )
                )
            if not db.get(PlatformSettings, 1):
                db.add(
                    PlatformSettings(
                        id=1,
                        brand_subscription_fee_egp=settings.BRAND_SUBSCRIPTION_FEE_EGP,
                        admin_vodafone_cash=settings.ADMIN_VODAFONE_CASH,
                        admin_instapay=settings.ADMIN_INSTAPAY,
                    )
                )
            for b in db.query(Brand).all():
                if not getattr(b, "status", None) or b.status is None:
                    b.status = BrandStatus.active
                elif b.status == BrandStatus.pending_subscription and b.products:
                    b.status = BrandStatus.active
            db.commit()
            print("Seed skipped — data already exists (admin/settings synced).")
            return

        admin = User(
            full_name="مسؤول X-Hub",
            email=settings.ADMIN_EMAIL.lower(),
            password_hash=hash_password("password123"),
            role=UserRole.admin,
            university_name="X-Hub",
        )
        student = User(
            full_name="أحمد محمد",
            email="ahmed@students.cu.edu.eg",
            password_hash=hash_password("password123"),
            role=UserRole.student,
            university_name="جامعة القاهرة",
            student_id="CU-2024-001",
        )
        regular = User(
            full_name="سارة علي",
            email="sara@student.asu.edu.eg",
            phone="01001234567",
            password_hash=hash_password("password123"),
            role=UserRole.regular,
        )
        owners_data = [
            {
                "user": {
                    "full_name": "نور حسن",
                    "email": "nour@students.cu.edu.eg",
                    "university_name": "جامعة القاهرة",
                    "student_id": "CU-BR-101",
                },
                "brand": {
                    "name": "Glow Lab",
                    "category": "cosmetics",
                    "location": "القاهرة",
                    "about": "مستحضرات عناية طبيعية صنعتها طالبات جامعة القاهرة.",
                    "logo": PLACEHOLDER["logo1"],
                    "cover": PLACEHOLDER["glow"],
                    "rating": 4.8,
                    "reviews": 126,
                    "vodafone_cash": "01001234567",
                    "instapay_number": "01001234567",
                },
                "products": [
                    ("سيروم فيتامين C", 249, PLACEHOLDER["glow"], "cosmetics"),
                    ("ليب جلوس روزي", 129, PLACEHOLDER["glow"], "cosmetics"),
                    ("كريم مرطب نهاري", 189, PLACEHOLDER["glow"], "cosmetics"),
                ],
            },
            {
                "user": {
                    "full_name": "يوسف كمال",
                    "email": "youssef@student.asu.edu.eg",
                    "university_name": "جامعة عين شمس",
                    "student_id": "ASU-882",
                },
                "brand": {
                    "name": "Cairo Threads",
                    "category": "clothing",
                    "location": "عين شمس",
                    "about": "ملابس شبابية بتصاميم مصرية معاصرة.",
                    "logo": PLACEHOLDER["logo2"],
                    "cover": PLACEHOLDER["fashion"],
                    "rating": 4.6,
                    "reviews": 89,
                    "vodafone_cash": "01119876543",
                    "instapay_number": "youssef@instapay",
                },
                "products": [
                    ("تيشيرت X-Hub", 350, PLACEHOLDER["fashion"], "clothing"),
                    ("هودي بنفسجي", 599, PLACEHOLDER["fashion"], "clothing"),
                    ("جاكيت خفيف", 720, PLACEHOLDER["fashion"], "clothing"),
                ],
            },
            {
                "user": {
                    "full_name": "مريم فادي",
                    "email": "mariam@std.alexu.edu.eg",
                    "university_name": "جامعة الإسكندرية",
                    "student_id": "ALX-441",
                },
                "brand": {
                    "name": "StepUp",
                    "category": "shoes",
                    "location": "الإسكندرية",
                    "about": "أحذية كاجوال مريحة للطلبة والحياة اليومية.",
                    "logo": PLACEHOLDER["logo3"],
                    "cover": PLACEHOLDER["shoes"],
                    "rating": 4.7,
                    "reviews": 54,
                    "vodafone_cash": "01221112222",
                    "instapay_number": "01221112222",
                },
                "products": [
                    ("سنيكر أبيض", 680, PLACEHOLDER["shoes"], "shoes"),
                    ("صندل صيفي", 320, PLACEHOLDER["shoes"], "shoes"),
                ],
            },
        ]

        db.add_all([admin, student, regular])
        db.flush()

        db.add(
            PlatformSettings(
                id=1,
                brand_subscription_fee_egp=settings.BRAND_SUBSCRIPTION_FEE_EGP,
                admin_vodafone_cash=settings.ADMIN_VODAFONE_CASH,
                admin_instapay=settings.ADMIN_INSTAPAY,
            )
        )

        for od in owners_data:
            uinfo = od["user"]
            binfo = od["brand"]
            code, slug = generate_brand_code(binfo["name"])
            owner = User(
                full_name=uinfo["full_name"],
                email=uinfo["email"],
                password_hash=hash_password("password123"),
                role=UserRole.brand_owner,
                university_name=uinfo["university_name"],
                student_id=uinfo["student_id"],
            )
            db.add(owner)
            db.flush()
            brand = Brand(
                owner_id=owner.id,
                name=binfo["name"],
                slug=slug,
                category=binfo["category"],
                logo_url=binfo["logo"],
                cover_url=binfo["cover"],
                about=binfo["about"],
                location=binfo["location"],
                rating=binfo["rating"],
                review_count=binfo["reviews"],
                brand_code=code,
                contact_email=uinfo["email"],
                vodafone_cash=binfo.get("vodafone_cash"),
                instapay_number=binfo.get("instapay_number"),
                status=BrandStatus.active,
            )
            db.add(brand)
            db.flush()
            for name, price, img, cat in od["products"]:
                db.add(
                    Product(
                        brand_id=brand.id,
                        name=name,
                        description=f"{name} من براند {binfo['name']} — صناعة طلابية مصرية.",
                        price_egp=price,
                        image_url=img,
                        category=cat,
                        rating=4.5,
                    )
                )

        # Extra accessory product via first brand later — skip
        today = date.today()
        workshops = [
            Workshop(
                title="أساسيات البراندنج",
                instructor="د. هبة منصور",
                mode=WorkshopMode.in_person,
                event_date=today + timedelta(days=10),
                duration="٣ ساعات",
                price_egp=150,
                cover_url=PLACEHOLDER["workshop"],
                description="تعلّم بناء هوية براند طلابي من الصفر.",
            ),
            Workshop(
                title="التسويق الرقمي للمبتدئين",
                instructor="أحمد رضا",
                mode=WorkshopMode.online,
                event_date=today + timedelta(days=18),
                duration="ساعتان",
                price_egp=99,
                cover_url=PLACEHOLDER["workshop"],
                description="استراتيجيات سوشيال ميديا لبراندك الطلابي.",
            ),
            Workshop(
                title="تصوير المنتجات بالهاتف",
                instructor="لينا سمير",
                mode=WorkshopMode.in_person,
                event_date=today + timedelta(days=25),
                duration="٤ ساعات",
                price_egp=200,
                cover_url=PLACEHOLDER["workshop"],
                description="جلسات عملية لتصوير منتجاتك باحترافية.",
            ),
        ]
        db.add_all(workshops)

        bazaars = [
            Bazaar(
                name="Bazaar X — جامعة القاهرة",
                university="جامعة القاهرة",
                location="الساحة الرئيسية — الجيزة",
                event_date=today + timedelta(days=14),
                event_time=time(10, 0),
                vendor_count=42,
                cover_url=PLACEHOLDER["bazaar"],
                description="بازار ريادة الأعمال السنوي لعرض البراندات الطلابية.",
            ),
            Bazaar(
                name="Pharos Market Day",
                university="جامعة فاروس",
                location="الحرم الجامعي — الإسكندرية",
                event_date=today + timedelta(days=21),
                event_time=time(11, 0),
                vendor_count=28,
                cover_url=PLACEHOLDER["bazaar"],
                description="يوم سوق مفتوح للبراندات والمنتجات اليدوية.",
            ),
            Bazaar(
                name="Ain Shams Startup Fair",
                university="جامعة عين شمس",
                location="كلية التجارة",
                event_date=today + timedelta(days=30),
                event_time=time(9, 30),
                vendor_count=35,
                cover_url=PLACEHOLDER["bazaar"],
                description="معرض ناشئين يضم براندات وورش عمل.",
            ),
        ]
        db.add_all(bazaars)

        notifications = [
            Notification(
                user_id=None,
                title="بازار جديد قريباً",
                body="Bazaar X في جامعة القاهرة بعد أسبوعين — سجّل الآن!",
                type="bazaar",
            ),
            Notification(
                user_id=None,
                title="ورشة التصوير",
                body="تذكير: ورشة تصوير المنتجات متاحة للحجز.",
                type="workshop",
            ),
            Notification(
                user_id=None,
                title="تحديث المنصة",
                body="أضفنا قسم أحدث المنتجات وروابط QR للبراندات.",
                type="update",
            ),
        ]
        db.add_all(notifications)
        db.commit()
        print("Seed completed successfully.")
        print("Demo logins (password: password123):")
        print("  admin:   " + settings.ADMIN_EMAIL.lower())
        print("  student: ahmed@students.cu.edu.eg")
        print("  regular: sara@student.asu.edu.eg")
        print("  brand:   nour@students.cu.edu.eg")
        print(f"  subscription fee: {settings.BRAND_SUBSCRIPTION_FEE_EGP} EGP")
        print(f"  admin vodafone: {settings.ADMIN_VODAFONE_CASH}")
    finally:
        db.close()


if __name__ == "__main__":
    seed()
