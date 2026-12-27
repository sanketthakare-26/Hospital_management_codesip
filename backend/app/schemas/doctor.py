"""Pydantic schemas for SmartCare Doctor Management API."""

from __future__ import annotations

import re
from datetime import date, datetime, time
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.appointment import AppointmentStatus

_MOBILE_RE = re.compile(r"^\+?\d{10,15}$")
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _normalize_mobile(value: str) -> str:
    cleaned = re.sub(r"[\s\-()]", "", value.strip())
    if not _MOBILE_RE.match(cleaned):
        raise ValueError("Mobile number must contain 10 to 15 digits (optional leading +).")
    return cleaned


def _normalize_email(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip().lower()
    if not cleaned:
        return None
    if not _EMAIL_RE.match(cleaned):
        raise ValueError("Invalid email address format.")
    return cleaned


def _strip_required(value: str, label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{label} must not be blank.")
    return cleaned


def _validate_fee(value: Decimal | None) -> Decimal | None:
    if value is None:
        return None
    if value < Decimal("0"):
        raise ValueError("Consultation fee must not be negative.")
    return value.quantize(Decimal("0.01"))


class DoctorCreate(BaseModel):
    """Payload for POST /api/doctors/. Rejects user-supplied id or doctor_code."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=1, max_length=150)
    specialization: str = Field(..., min_length=1, max_length=120)
    department: str = Field(..., min_length=1, max_length=120)
    mobile_number: str = Field(..., min_length=10, max_length=20)
    email: str | None = Field(default=None, max_length=255)
    consultation_fee: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=10, decimal_places=2)
    availability: str = Field(default="available", min_length=1, max_length=50)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        return _strip_required(v, "Full name")

    @field_validator("specialization")
    @classmethod
    def validate_specialization(cls, v: str) -> str:
        return _strip_required(v, "Specialization")

    @field_validator("department")
    @classmethod
    def validate_department(cls, v: str) -> str:
        return _strip_required(v, "Department")

    @field_validator("availability")
    @classmethod
    def validate_availability(cls, v: str) -> str:
        return _strip_required(v, "Availability")

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, v: str) -> str:
        return _normalize_mobile(v)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str | None) -> str | None:
        return _normalize_email(v)

    @field_validator("consultation_fee")
    @classmethod
    def validate_consultation_fee(cls, v: Decimal) -> Decimal:
        return _validate_fee(v)  # type: ignore[return-value]


class DoctorUpdate(BaseModel):
    """Payload for PUT /api/doctors/{doctor_id}. Preserves id and doctor_code."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    specialization: str | None = Field(default=None, min_length=1, max_length=120)
    department: str | None = Field(default=None, min_length=1, max_length=120)
    mobile_number: str | None = Field(default=None, min_length=10, max_length=20)
    email: str | None = Field(default=None, max_length=255)
    consultation_fee: Decimal | None = Field(default=None, ge=0, max_digits=10, decimal_places=2)
    availability: str | None = Field(default=None, min_length=1, max_length=50)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str | None) -> str | None:
        return None if v is None else _strip_required(v, "Full name")

    @field_validator("specialization")
    @classmethod
    def validate_specialization(cls, v: str | None) -> str | None:
        return None if v is None else _strip_required(v, "Specialization")

    @field_validator("department")
    @classmethod
    def validate_department(cls, v: str | None) -> str | None:
        return None if v is None else _strip_required(v, "Department")

    @field_validator("availability")
    @classmethod
    def validate_availability(cls, v: str | None) -> str | None:
        return None if v is None else _strip_required(v, "Availability")

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, v: str | None) -> str | None:
        return None if v is None else _normalize_mobile(v)

    @field_validator("email")
    @classmethod
    def validate_email(cls, v: str | None) -> str | None:
        return _normalize_email(v)

    @field_validator("consultation_fee")
    @classmethod
    def validate_consultation_fee(cls, v: Decimal | None) -> Decimal | None:
        return _validate_fee(v)


class DoctorStatusUpdate(BaseModel):
    """Payload for PATCH /api/doctors/{doctor_id}/status."""

    model_config = ConfigDict(extra="forbid")

    is_active: bool


class DoctorResponse(BaseModel):
    """Standard doctor representation returned by doctor endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    doctor_code: str
    full_name: str
    specialization: str
    department: str
    mobile_number: str
    email: str | None = None
    consultation_fee: Decimal
    availability: str
    is_active: bool
    created_at: datetime
    updated_at: datetime


class DoctorDetailResponse(DoctorResponse):
    """Detailed doctor profile including appointment total and account link flag."""

    total_appointments: int = 0
    has_login_account: bool = False


class DoctorListResponse(BaseModel):
    """Paginated list response for GET /api/doctors/."""

    items: list[DoctorResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class DoctorAppointmentSummaryItem(BaseModel):
    """Minimal appointment entry returned by GET /api/doctors/{doctor_id}/appointments."""

    id: int
    appointment_code: str
    patient_id: int
    patient_name: str
    appointment_date: date
    appointment_time: time
    reason: str | None = None
    consultation_fee: Decimal
    status: AppointmentStatus


class DoctorAppointmentListResponse(BaseModel):
    """Paginated appointment summary list for a doctor."""

    doctor_id: int
    doctor_code: str
    items: list[DoctorAppointmentSummaryItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class DoctorDashboardResponse(BaseModel):
    """Today's appointment and patient summary for a doctor."""

    doctor_id: int
    doctor_code: str
    date: date
    timezone_assumption: str = "server_local_date"
    today_total_appointments: int
    today_ongoing_appointments: int
    today_completed_appointments: int
    today_assigned_patients: int
