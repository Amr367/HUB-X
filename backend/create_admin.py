"""CLI script to create or reset the Admin user on the server."""
import sys
import os

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

# Add backend directory to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.core.config import get_settings
from app.models import User, UserRole, PlatformSettings

def setup_admin(email: str = None, password: str = "password123", full_name: str = "Admin"):
    settings = get_settings()
    admin_email = (email or settings.ADMIN_EMAIL).strip().lower()
    db = SessionLocal()

    try:
        # Check if platform settings exist
        ps = db.get(PlatformSettings, 1)
        if not ps:
            db.add(
                PlatformSettings(
                    id=1,
                    brand_subscription_fee_egp=settings.BRAND_SUBSCRIPTION_FEE_EGP,
                    admin_vodafone_cash=settings.ADMIN_VODAFONE_CASH,
                    admin_instapay=settings.ADMIN_INSTAPAY,
                )
            )
            db.commit()

        # Check if user already exists
        user = db.query(User).filter(User.email == admin_email).first()
        if user:
            user.password_hash = hash_password(password)
            user.role = UserRole.admin
            user.full_name = full_name
            db.commit()
            print("==================================================")
            print("[SUCCESS] Admin account updated successfully!")
            print(f"Email:    {admin_email}")
            print(f"Password: {password}")
            print(f"Role:     {user.role.value}")
            print("==================================================")
        else:
            new_admin = User(
                full_name=full_name,
                email=admin_email,
                password_hash=hash_password(password),
                role=UserRole.admin,
                university_name="X-Hub Admin",
            )
            db.add(new_admin)
            db.commit()
            print("==================================================")
            print("[SUCCESS] New Admin account created successfully!")
            print(f"Email:    {admin_email}")
            print(f"Password: {password}")
            print(f"Role:     {new_admin.role.value}")
            print("==================================================")
    except Exception as e:
        print(f"[ERROR] Failed to setup admin account: {e}")
        db.rollback()
    finally:
        db.close()


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Create or reset X-Hub Admin account")
    parser.add_argument("--email", "-e", type=str, default=None, help="Admin email")
    parser.add_argument("--password", "-p", type=str, default="password123", help="Admin password")
    args = parser.parse_args()

    setup_admin(email=args.email, password=args.password)
