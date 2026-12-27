from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import settings


class Base(DeclarativeBase):
    """Shared declarative base for all SQLAlchemy ORM models."""


engine = create_engine(
    settings.database_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    echo=False,
    connect_args={"connect_timeout": 3},
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db() -> Generator[Session, None, None]:
    """Reusable FastAPI dependency providing a scoped SQLAlchemy session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> tuple[bool, str]:
    """
    Execute a lightweight `SELECT 1` query against MySQL to verify connectivity.

    Returns (is_connected, detail_message).
    Never reports a false positive when credentials are missing or MySQL is offline.
    """
    if not settings.DB_USER:
        return False, "DB_USER is not configured in .env"

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True, "MySQL connection established"
    except SQLAlchemyError as exc:
        return False, f"Database unavailable: {exc.__class__.__name__}"
    except Exception as exc:
        return False, f"Database connection error: {exc.__class__.__name__}"
