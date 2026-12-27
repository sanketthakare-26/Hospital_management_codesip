from __future__ import annotations

from datetime import datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.appointment import Appointment
    from app.models.doctor import Doctor
    from app.models.patient import Patient
    from app.models.prescription import Prescription


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Consultation(Base):
    """Clinical consultation record linked one-to-one with an appointment."""

    __tablename__ = "consultations"
    __table_args__ = (
        CheckConstraint("pulse IS NULL OR pulse >= 0", name="ck_consultations_pulse_non_negative"),
        CheckConstraint("weight IS NULL OR weight >= 0", name="ck_consultations_weight_non_negative"),
        CheckConstraint(
            "temperature IS NULL OR temperature >= 0",
            name="ck_consultations_temperature_non_negative",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    appointment_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("appointments.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
    )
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
    chief_complaint: Mapped[str | None] = mapped_column(Text, nullable=True)
    diagnosis: Mapped[str | None] = mapped_column(Text, nullable=True)
    clinical_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    advice: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Optional vitals
    blood_pressure: Mapped[str | None] = mapped_column(String(30), nullable=True)
    temperature: Mapped[Decimal | None] = mapped_column(Numeric(5, 2), nullable=True)
    pulse: Mapped[int | None] = mapped_column(Integer, nullable=True)
    weight: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)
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
    appointment: Mapped[Appointment] = relationship("Appointment", back_populates="consultation")
    patient: Mapped[Patient] = relationship("Patient", back_populates="consultations")
    doctor: Mapped[Doctor] = relationship("Doctor", back_populates="consultations")
    prescriptions: Mapped[list[Prescription]] = relationship(
        "Prescription",
        back_populates="consultation",
    )

    def __repr__(self) -> str:
        return f"<Consultation id={self.id} appointment_id={self.appointment_id}>"
