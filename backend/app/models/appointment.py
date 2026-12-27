from __future__ import annotations

import enum
from datetime import date, datetime, time, timezone
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    Date,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    Time,
    func,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.consultation import Consultation
    from app.models.doctor import Doctor
    from app.models.invoice import Invoice
    from app.models.patient import Patient


class AppointmentStatus(str, enum.Enum):
    """Simplified two-status workflow shared across Reception and Doctor modules."""

    ONGOING = "ONGOING"
    COMPLETED = "COMPLETED"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Appointment(Base):
    """Patient appointment linking a patient and a doctor."""

    __tablename__ = "appointments"
    __table_args__ = (
        CheckConstraint(
            "consultation_fee >= 0",
            name="ck_appointments_consultation_fee_non_negative",
        ),
        Index(
            "ix_appointments_doctor_date_status",
            "doctor_id",
            "appointment_date",
            "status",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    appointment_code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("patients.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    doctor_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("doctors.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    appointment_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    appointment_time: Mapped[time] = mapped_column(Time, nullable=False)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    consultation_fee: Mapped[Decimal] = mapped_column(
        Numeric(10, 2),
        nullable=False,
        default=Decimal("0.00"),
        server_default=text("0.00"),
    )
    status: Mapped[AppointmentStatus] = mapped_column(
        SAEnum(
            AppointmentStatus,
            name="appointment_status",
            native_enum=False,
            create_constraint=True,
            length=20,
        ),
        nullable=False,
        default=AppointmentStatus.ONGOING,
        server_default=text("'ONGOING'"),
        index=True,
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
    patient: Mapped[Patient] = relationship("Patient", back_populates="appointments")
    doctor: Mapped[Doctor] = relationship("Doctor", back_populates="appointments")
    consultation: Mapped[Consultation | None] = relationship(
        "Consultation",
        back_populates="appointment",
        uselist=False,
    )
    invoice: Mapped[Invoice | None] = relationship(
        "Invoice",
        back_populates="appointment",
        uselist=False,
    )

    def __repr__(self) -> str:
        return (
            f"<Appointment id={self.id} code={self.appointment_code!r} "
            f"status={self.status.value!r}>"
        )
