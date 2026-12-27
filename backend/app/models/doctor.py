from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    Integer,
    Numeric,
    String,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.appointment import Appointment
    from app.models.consultation import Consultation
    from app.models.invoice import Invoice
    from app.models.prescription import Prescription
    from app.models.user import User


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Doctor(Base):
    """Doctor profile and scheduling metadata."""

    __tablename__ = "doctors"
    __table_args__ = (
        CheckConstraint("consultation_fee >= 0", name="ck_doctors_consultation_fee_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    doctor_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    specialization: Mapped[str] = mapped_column(String(120), nullable=False)
    department: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    mobile_number: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    # MySQL UNIQUE permits multiple NULL values, so email is unique when provided.
    email: Mapped[str | None] = mapped_column(String(255), unique=True, nullable=True)
    consultation_fee: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        default=Decimal("0.00"),
        server_default=text("0.00"),
    )
    availability: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="available",
        server_default=text("'available'"),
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
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
        server_default=text("1"),
    )

    # Relationships (no cascading deletes to protect clinical and billing records)
    appointments: Mapped[list[Appointment]] = relationship(
        "Appointment",
        back_populates="doctor",
    )
    consultations: Mapped[list[Consultation]] = relationship(
        "Consultation",
        back_populates="doctor",
    )
    prescriptions: Mapped[list[Prescription]] = relationship(
        "Prescription",
        back_populates="doctor",
    )
    invoices: Mapped[list[Invoice]] = relationship(
        "Invoice",
        back_populates="doctor",
    )
    user_account: Mapped[User | None] = relationship(
        "User",
        back_populates="doctor",
        uselist=False,
    )

    def __repr__(self) -> str:
        return f"<Doctor id={self.id} code={self.doctor_code!r} name={self.full_name!r}>"
