from __future__ import annotations

import enum
from datetime import datetime, timezone
from decimal import Decimal
from typing import TYPE_CHECKING

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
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
    from app.models.doctor import Doctor
    from app.models.patient import Patient
    from app.models.payment import Payment


class PaymentStatus(str, enum.Enum):
    """Payment lifecycle status shared by invoices and payment transactions."""

    PENDING = "PENDING"
    PARTIAL = "PARTIAL"
    PAID = "PAID"
    FAILED = "FAILED"
    VOID = "VOID"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Invoice(Base):
    """Billing invoice linked one-to-one with an appointment."""

    __tablename__ = "invoices"
    __table_args__ = (
        CheckConstraint(
            "consultation_charge >= 0",
            name="ck_invoices_consultation_charge_non_negative",
        ),
        CheckConstraint(
            "additional_charges >= 0",
            name="ck_invoices_additional_charges_non_negative",
        ),
        CheckConstraint("discount >= 0", name="ck_invoices_discount_non_negative"),
        CheckConstraint("tax >= 0", name="ck_invoices_tax_non_negative"),
        CheckConstraint("total_amount >= 0", name="ck_invoices_total_amount_non_negative"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    invoice_number: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    patient_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("patients.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    appointment_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("appointments.id", ondelete="RESTRICT"),
        nullable=False,
        unique=True,
    )
    doctor_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("doctors.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    consultation_charge: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
        server_default=text("0.00"),
    )
    additional_charges: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
        server_default=text("0.00"),
    )
    discount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
        server_default=text("0.00"),
    )
    tax: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
        server_default=text("0.00"),
    )
    total_amount: Mapped[Decimal] = mapped_column(
        Numeric(12, 2),
        nullable=False,
        default=Decimal("0.00"),
        server_default=text("0.00"),
    )
    payment_status: Mapped[PaymentStatus] = mapped_column(
        SAEnum(
            PaymentStatus,
            name="invoice_payment_status",
            native_enum=False,
            create_constraint=True,
            length=20,
        ),
        nullable=False,
        default=PaymentStatus.PENDING,
        server_default=text("'PENDING'"),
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

    # Relationships (no cascading deletes to protect billing history)
    patient: Mapped[Patient] = relationship("Patient", back_populates="invoices")
    appointment: Mapped[Appointment] = relationship("Appointment", back_populates="invoice")
    doctor: Mapped[Doctor] = relationship("Doctor", back_populates="invoices")
    payments: Mapped[list[Payment]] = relationship(
        "Payment",
        back_populates="invoice",
    )

    def __repr__(self) -> str:
        return (
            f"<Invoice id={self.id} number={self.invoice_number!r} "
            f"status={self.payment_status.value!r}>"
        )
