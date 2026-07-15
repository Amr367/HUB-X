"""Create tables without Alembic (useful for SQLite local bootstrap)."""
from app.core.database import Base, engine
from app import models  # noqa: F401


def main():
    Base.metadata.create_all(bind=engine)
    print("Tables created.")


if __name__ == "__main__":
    main()
