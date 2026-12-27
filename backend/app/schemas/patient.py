"""Pydantic schemas for SmartCare Patient Management API."""

from __future__ import annotations

import re
from datetime import date, datetime, time
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.appointment import AppointmentStatus

_MOBILE_RE = re.compile(r"^\+?\d{10,15}$")


def calculate_age_from_dob(dob: date | None) -> int | None:
    """Calculate exact age in completed years from a date of birth."""
    if dob is None:
        return None
    today = date.today()
    years = today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))
    return max(years, 0)


def _normalize_mobile(value: str) -> str:
    cleaned = re.sub(r"[\s\-()]", "", value.strip())
    if not _MOBILE_RE.match(cleaned):
        raise ValueError("Mobile number must contain 10 to 15 digits (optional leading +).")
    return cleaned


def _validate_dob(value: date | None) -> date | None:
    if value is None:
        return None
    today = date.today()
    if value > today:
        raise ValueError("Date of birth cannot be in the future.")
    if calculate_age_from_dob(value) > 150:
        raise ValueError("Date of birth exceeds valid age range (0-150 years).")
    return value


class PatientCreate(BaseModel):
    """Payload for POST /api/patients/. Rejects user-supplied id or patient_code."""

    model_config = ConfigDict(extra="forbid")

    full_name: str = Field(..., min_length=1, max_length=150)
    date_of_birth: date | None = None
    age: int | None = Field(default=None, ge=0, le=150)
    gender: str | None = Field(default=None, max_length=20)
    mobile_number: str = Field(..., min_length=10, max_length=20)
    address: str | None = None
    emergency_contact: str | None = Field(default=None, max_length=150)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Full name must not be blank.")
        return cleaned

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, v: str) -> str:
        return _normalize_mobile(v)

    @field_validator("date_of_birth")
    @classmethod
    def validate_date_of_birth(cls, v: date | None) -> date | None:
        return _validate_dob(v)

    @field_validator("gender")
    @classmethod
    def validate_gender(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @field_validator("address", "emergency_contact")
    @classmethod
    def strip_optional_text(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None

    @model_validator(mode="after")
    def derive_age_from_dob(self) -> PatientCreate:
        if self.date_of_birth is not None:
            self.age = calculate_age_from_dob(self.date_of_birth)
        return self


class PatientUpdate(BaseModel):
    """Payload for PUT /api/patients/{patient_id}. Preserves id and patient_code."""

    model_config = ConfigDict(extra="forbid")

    full_name: str | None = Field(default=None, min_length=1, max_length=150)
    date_of_birth: date | None = None
    age: int | None = Field(default=None, ge=0, le=150)
    gender: str | None = Field(default=None, max_length=20)
    mobile_number: str | None = Field(default=None, min_length=10, max_length=20)
    address: str | None = None
    emergency_contact: str | None = Field(default=None, max_length=150)

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Full name must not be blank.")
        return cleaned

    @field_validator("mobile_number")
    @classmethod
    def validate_mobile_number(cls, v: str | None) -> str | None:
        if v is None:
            return None
        return _normalize_mobile(v)

    @field_validator("date_of_birth")
    @classmethod
    def validate_date_of_birth(cls, v: date | None) -> date | None:
        return _validate_dob(v)

    @field_validator("gender", "address", "emergency_contact")
    @classmethod
    def strip_optional_text(cls, v: str | None) -> str | None:
        if v is None:
            return None
        cleaned = v.strip()
        return cleaned or None


class PatientStatusUpdate(BaseModel):
    """Payload for PATCH /api/patients/{patient_id}/status."""

    model_config = ConfigDict(extra="forbid")

    is_active: bool


class PatientResponse(BaseModel):
    """Standard patient representation returned by patient endpoints."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    patient_code: str
    full_name: str
    date_of_birth: date | None = None
    age: int | None = None
    gender: str | None = None
    mobile_number: str
    address: str | None = None
    emergency_contact: str | None = None
    is_active: bool
    created_at: datetime
    updated_at: datetime


class PatientDetailResponse(PatientResponse):
    """Detailed patient response including role-scoped appointment count."""

    total_appointments: int = 0


class PatientListResponse(BaseModel):
    """Paginated list response for GET /api/patients/."""

    items: list[PatientResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class PatientAppointmentHistoryItem(BaseModel):
    """Appointment summary returned by GET /api/patients/{patient_id}/appointments."""

    id: int
    appointment_code: str
    appointment_date: date
    appointment_time: time
    doctor_id: int
    doctor_code: str
    doctor_name: str
    doctor_department: str
    reason: str | None = None
    consultation_fee: Decimal
    status: AppointmentStatus


class PatientAppointmentHistoryResponse(BaseModel):
    """Appointment history wrapper for a patient."""

    patient_id: int
    patient_code: str
    items: list[PatientAppointmentHistoryItem]
    total: int
