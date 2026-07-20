from pydantic_settings import BaseSettings
from functools import lru_cache
import warnings


class Settings(BaseSettings):
    APP_ENV: str = "development"  # development | production
    DATABASE_URL: str = "postgresql+psycopg2://xhub:xhub_secret@localhost:5432/xhub"
    SECRET_KEY: str = "change-me-in-production-xhub-2026"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    FRONTEND_URL: str = "http://localhost:5173"
    UPLOAD_DIR: str = "uploads"
    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"
    UNIVERSITY_EMAIL_DOMAINS: str = (
        "edu.eg,students.cu.edu.eg,student.asu.edu.eg,"
        "std.alexu.edu.eg,students.helwan.edu.eg,eng.asu.edu.eg"
    )
    SHIPPING_FEE_EGP: float = 40.0
    BRAND_SUBSCRIPTION_FEE_EGP: float = 299.0
    ADMIN_VODAFONE_CASH: str = "01000000000"
    ADMIN_INSTAPAY: str = "01000000000"
    ADMIN_EMAIL: str = "admin@students.cu.edu.eg"
    FIREBASE_CREDENTIALS_PATH: str | None = None
    FIREBASE_CREDENTIALS_JSON: str | None = None
    FIREBASE_STORAGE_BUCKET: str | None = None


    @property
    def is_production(self) -> bool:
        return self.APP_ENV.lower() == "production"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def university_domains_list(self) -> list[str]:
        return [d.strip().lower() for d in self.UNIVERSITY_EMAIL_DOMAINS.split(",") if d.strip()]

    def validate_for_runtime(self) -> None:
        weak = (
            not self.SECRET_KEY
            or self.SECRET_KEY.startswith("change-me")
            or len(self.SECRET_KEY) < 32
        )
        if self.is_production and weak:
            raise RuntimeError(
                "SECRET_KEY ضعيف أو افتراضي — عيّن مفتاح عشوائي قوي (>=32 حرف) قبل الإنتاج"
            )
        if weak:
            warnings.warn(
                "SECRET_KEY افتراضي/ضعيف — غيّره قبل رفع المنصة على السيرفر",
                UserWarning,
                stacklevel=2,
            )

    class Config:
        env_file = ".env"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    s = Settings()
    s.validate_for_runtime()
    return s
