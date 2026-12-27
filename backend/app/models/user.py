from __future__ import annotations

import enum
from datetime import datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Integer,
    String,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.doctor import Doctor


class UserRole(str, enum.Enum):
    """Application roles for SmartCare role-based access control."""

    RECEPTION = "RECEPTION"
    DOCTOR = "DOCTOR"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    """Authenticated staff account (Reception or Doctor)."""

    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "(role <> 'DOCTOR') OR (doctor_id IS NOT NULL)",
            name="ck_users_doctor_requires_doctor_id",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    username: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    # MySQL UNIQUE permits multiple NULL values, so email is unique when provided.
    email: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(
            UserRole,
            name="user_role",
            native_enum=False,
            create_constraint=True,
            length=20,
        ),
        nullable=False,
        index=True,
    )
    # Unique so a single Doctor record cannot be linked to multiple login accounts.
    doctor_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("doctors.id", ondelete="RESTRICT"),
        nullable=True,
        unique=True,
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("1"),
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        onupdate=_utc_now,
        server_default=func.now(),
    )

    # Relationships
    doctor: Mapped[Doctor | None] = relationship("Doctor", back_populates="user_account")

    def __repr__(self) -> str:
        return (
            f"<User id={self.id} username={self.username!r} "
            f"role={self.role.value!r} doctor_id={self.doctor_id}>"
        )
