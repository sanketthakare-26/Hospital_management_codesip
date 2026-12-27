"""Central SQLAlchemy ORM model registry for SmartCare HMS.

Importing this package registers all models on `Base.metadata` so Alembic
autogeneration and SQLAlchemy relationship resolution work without circular imports.
"""

from app.core.database import Base
from app.models.appointment import Appointment, AppointmentStatus
from app.models.consultation import Consultation
from app.models.doctor import Doctor
from app.models.invoice import Invoice, PaymentStatus
from app.models.patient import Patient
from app.models.payment import Payment, PaymentMethod
from app.models.prescription import Prescription
from app.models.prescription_medicine import PrescriptionMedicine
from app.models.user import User, UserRole

__all__ = [
    "Base",
    "Patient",
    "Doctor",
    "Appointment",
    "AppointmentStatus",
    "Consultation",
    "Prescription",
    "PrescriptionMedicine",
    "Invoice",
    "PaymentStatus",
    "Payment",
    "PaymentMethod",
    "User",
    "UserRole",
]
