from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import CheckConstraint, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

if TYPE_CHECKING:
    from app.models.prescription import Prescription


class PrescriptionMedicine(Base):
    """Individual medicine line item belonging to a prescription."""

    __tablename__ = "prescription_medicines"
    __table_args__ = (
        CheckConstraint(
            "quantity IS NULL OR quantity > 0",
            name="ck_prescription_medicines_quantity_positive",
        ),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    prescription_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("prescriptions.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    medicine_name: Mapped[str] = mapped_column(String(200), nullable=False, index=True)
    strength: Mapped[str | None] = mapped_column(String(80), nullable=True)
    dosage: Mapped[str | None] = mapped_column(String(80), nullable=True)
    frequency: Mapped[str | None] = mapped_column(String(80), nullable=True)
    duration: Mapped[str | None] = mapped_column(String(80), nullable=True)
    quantity: Mapped[int | None] = mapped_column(Integer, nullable=True)
    instructions: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Relationships
    prescription: Mapped[Prescription] = relationship(
        "Prescription",
        back_populates="medicines",
    )

    def __repr__(self) -> str:
        return (
            f"<PrescriptionMedicine id={self.id} prescription_id={self.prescription_id} "
            f"medicine={self.medicine_name!r}>"
        )
