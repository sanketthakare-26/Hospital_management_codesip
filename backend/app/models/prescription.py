from __future__ import annotations

from datetime import date, datetime, timezone
from typing import TYPE_CHECKING

from sqlalchemy import Date, DateTime, ForeignKey, Integer, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.consultation import Consultation
    from app.models.doctor import Doctor
    from app.models.patient import Patient
    from app.models.prescription_medicine import PrescriptionMedicine


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Prescription(Base):
    """Prescription issued during a consultation."""

    __tablename__ = "prescriptions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    consultation_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("consultations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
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
    prescription_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        server_default=func.now(),
    )

    # Relationships (no cascading deletes to preserve prescription history)
    consultation: Mapped[Consultation] = relationship(
        "Consultation",
        back_populates="prescriptions",
    )
    patient: Mapped[Patient] = relationship("Patient", back_populates="prescriptions")
    doctor: Mapped[Doctor] = relationship("Doctor", back_populates="prescriptions")
    medicines: Mapped[list[PrescriptionMedicine]] = relationship(
        "PrescriptionMedicine",
        back_populates="prescription",
    )

    def __repr__(self) -> str:
        return (
            f"<Prescription id={self.id} consultation_id={self.consultation_id} "
            f"date={self.prescription_date}>"
        )
