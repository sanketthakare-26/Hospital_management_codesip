"""Pydantic schemas for SmartCare Consultation Management API."""

from __future__ import annotations

import re
from datetime import date, datetime, time
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.appointment import AppointmentStatus

_BP_RE = re.compile(r"^\d{2,3}/\d{2,3}(\s*mmHg)?$", re.IGNORECASE)


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _validate_bp(value: str | None) -> str | None:
    cleaned = _strip_optional(value)
    if cleaned is None:
        return None
    if not _BP_RE.match(cleaned):
        raise ValueError("Blood pressure must follow format like '120/80' or '120/80 mmHg'.")
    return cleaned


class ConsultationCreate(BaseModel):
    """
    Payload for POST /api/consultations/.

    `patient_id` and `doctor_id` are derived server-side from the appointment
    and rejected if supplied by the client.
    """

    model_config = ConfigDict(extra="forbid")

    appointment_id: int = Field(..., gt=0)
    chief_complaint: str = Field(..., min_length=1, max_length=2000)
    diagnosis: str | None = Field(default=None, max_length=2000)
    clinical_notes: str | None = Field(default=None, max_length=4000)
    advice: str | None = Field(default=None, max_length=2000)
    # Optional vitals
    blood_pressure: str | None = Field(default=None, max_length=30)
    temperature: Decimal | None = Field(default=None, ge=Decimal("25.00"), le=Decimal("120.00"), max_digits=5, decimal_places=2)
    pulse: int | None = Field(default=None, ge=20, le=250)
    weight: Decimal | None = Field(default=None, gt=Decimal("0"), le=Decimal("500.00"), max_digits=6, decimal_places=2)

    @field_validator("chief_complaint")
    @classmethod
    def validate_chief_complaint(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Chief complaint must not be blank.")
        return cleaned

    @field_validator("diagnosis", "clinical_notes", "advice")
    @classmethod
    def validate_optional_text(cls, v: str | None) -> str | None:
        return _strip_optional(v)

    @field_validator("blood_pressure")
    @classmethod
    def validate_blood_pressure(cls, v: str | None) -> str | None:
        return _validate_bp(v)


class ConsultationUpdate(BaseModel):
    """Payload for PUT /api/consultations/{consultation_id} (assigned Doctor only)."""

    model_config = ConfigDict(extra="forbid")

    chief_complaint: str | None = Field(default=None, min_length=1, max_length=2000)
    diagnosis: str | None = Field(default=None, max_length=2000)
    clinical_notes: str | None = Field(default=None, max_length=4000)
    advice: str | None = Field(default=None, max_length=2000)
    blood_pressure: str | None = Field(default=None, max_length=30)
    temperature: Decimal | None = Field(default=None, ge=Decimal("25.00"), le=Decimal("120.00"), max_digits=5, decimal_places=2)
    pulse: int | None = Field(default=None, ge=20, le=250)
    weight: Decimal | None = Field(default=None, gt=Decimal("0"), le=Decimal("500.00"), max_digits=6, decimal_places=2)

    @field_validator("chief_complaint")
    @classmethod
    def validate_chief_complaint(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Chief complaint must not be blank.")
        return cleaned

    @field_validator("diagnosis", "clinical_notes", "advice")
    @classmethod
    def validate_optional_text(cls, v: str | None) -> str | None:
        return _strip_optional(v)

    @field_validator("blood_pressure")
    @classmethod
    def validate_blood_pressure(cls, v: str | None) -> str | None:
        return _validate_bp(v)


class ConsultationPatientSummary(BaseModel):
    id: int
    patient_code: str
    full_name: str


class ConsultationDoctorSummary(BaseModel):
    id: int
    doctor_code: str
    full_name: str
    department: str
    specialization: str


class ConsultationAppointmentSummary(BaseModel):
    id: int
    appointment_code: str
    appointment_date: date
    appointment_time: time
    status: AppointmentStatus


class ConsultationPrescriptionSummary(BaseModel):
    id: int
    prescription_date: date
    notes: str | None = None
    medicine_count: int
    created_at: datetime


class ConsultationResponse(BaseModel):
    """Standard consultation representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    appointment_id: int
    patient_id: int
    doctor_id: int
    chief_complaint: str | None = None
    diagnosis: str | None = None
    clinical_notes: str | None = None
    advice: str | None = None
    blood_pressure: str | None = None
    temperature: Decimal | None = None
    pulse: int | None = None
    weight: Decimal | None = None
    created_at: datetime
    updated_at: datetime


class ConsultationDetailResponse(ConsultationResponse):
    """Consultation enriched with minimal patient, doctor, appointment, and Rx summaries."""

    patient: ConsultationPatientSummary
    doctor: ConsultationDoctorSummary
    appointment: ConsultationAppointmentSummary
    prescriptions: list[ConsultationPrescriptionSummary] = Field(default_factory=list)


class ConsultationListResponse(BaseModel):
    """Paginated consultation list response."""

    items: list[ConsultationDetailResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class PatientConsultationListResponse(BaseModel):
    """Paginated consultation history for GET /api/patients/{patient_id}/consultations."""

    patient_id: int
    patient_code: str
    items: list[ConsultationDetailResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
