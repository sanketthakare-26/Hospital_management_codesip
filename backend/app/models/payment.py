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
from app.models.invoice import PaymentStatus

if TYPE_CHECKING:
    from app.models.invoice import Invoice


class PaymentMethod(str, enum.Enum):
    """Supported payment methods for SmartCare billing."""

    CASH = "CASH"
    ONLINE = "ONLINE"


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


class Payment(Base):
    """Payment transaction recorded against an invoice."""

    __tablename__ = "payments"
    __table_args__ = (
        CheckConstraint("amount > 0", name="ck_payments_amount_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    invoice_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("invoices.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    amount: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    payment_method: Mapped[PaymentMethod] = mapped_column(
        SAEnum(
            PaymentMethod,
            name="payment_method",
            native_enum=False,
            create_constraint=True,
            length=20,
        ),
        nullable=False,
    )
    payment_reference: Mapped[str | None] = mapped_column(String(120), nullable=True)
    payment_date: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=_utc_now,
        server_default=func.now(),
        index=True,
    )
    payment_status: Mapped[PaymentStatus] = mapped_column(
        SAEnum(
            PaymentStatus,
            name="payment_status",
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

    # Relationships
    invoice: Mapped[Invoice] = relationship("Invoice", back_populates="payments")

    def __repr__(self) -> str:
        return (
            f"<Payment id={self.id} invoice_id={self.invoice_id} "
            f"method={self.payment_method.value!r} status={self.payment_status.value!r}>"
        )
