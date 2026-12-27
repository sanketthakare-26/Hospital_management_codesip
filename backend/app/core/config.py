from functools import lru_cache
from urllib.parse import quote_plus

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """Environment-based configuration for SmartCare HMS API."""

    APP_NAME: str = "SmartCare Hospital Management System"
    APP_VERSION: str = "1.0.0"
    APP_ENV: str = "development"
    APP_SECRET_KEY: str = ""

    # JWT authentication configuration (JWT_SECRET_KEY falls back to APP_SECRET_KEY)
    JWT_SECRET_KEY: str = ""
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    DB_HOST: str = "localhost"
    DB_PORT: int = 3306
    DB_NAME: str = "smartcare_db"
    DB_USER: str = ""
    DB_PASSWORD: str = ""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> list[str]:
        return [
            origin.strip()
            for origin in self.CORS_ORIGINS.split(",")
            if origin.strip()
        ]

    @property
    def jwt_signing_key(self) -> str:
        """Return the configured secret key used for signing and verifying JWTs."""
        key = self.JWT_SECRET_KEY or self.APP_SECRET_KEY
        if not key:
            raise ValueError(
                "Neither JWT_SECRET_KEY nor APP_SECRET_KEY is configured in backend/.env."
            )
        return key

    @property
    def database_url(self) -> str:
        """Build a properly escaped SQLAlchemy PyMySQL connection URL."""
        encoded_user = quote_plus(self.DB_USER)
        encoded_password = quote_plus(self.DB_PASSWORD)
        return (
            f"mysql+pymysql://{encoded_user}:{encoded_password}"
            f"@{self.DB_HOST}:{self.DB_PORT}/{self.DB_NAME}"
            "?charset=utf8mb4"
        )


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
