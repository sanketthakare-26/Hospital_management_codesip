"""Pydantic schemas for SmartCare Appointment Management API."""

from __future__ import annotations

from datetime import date, datetime, time
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.appointment import AppointmentStatus


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _validate_fee(value: Decimal | None) -> Decimal | None:
    if value is None:
        return None
    if value < Decimal("0"):
        raise ValueError("Consultation fee must not be negative.")
    return value.quantize(Decimal("0.01"))


class AppointmentCreate(BaseModel):
    """Payload for POST /api/appointments/. Rejects user-supplied id or appointment_code."""

    model_config = ConfigDict(extra="forbid")

    patient_id: int = Field(..., gt=0)
    doctor_id: int = Field(..., gt=0)
    appointment_date: date
    appointment_time: time
    reason: str | None = Field(default=None, max_length=1000)
    consultation_fee: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=10,
        decimal_places=2,
    )

    @field_validator("appointment_date")
    @classmethod
    def validate_not_past_date(cls, v: date) -> date:
        if v < date.today():
            raise ValueError("Appointment date cannot be in the past.")
        return v

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, v: str | None) -> str | None:
        return _strip_optional(v)

    @field_validator("consultation_fee")
    @classmethod
    def validate_consultation_fee(cls, v: Decimal | None) -> Decimal | None:
        return _validate_fee(v)


class AppointmentUpdate(BaseModel):
    """Payload for PUT /api/appointments/{appointment_id}. Preserves id and appointment_code."""

    model_config = ConfigDict(extra="forbid")

    patient_id: int | None = Field(default=None, gt=0)
    doctor_id: int | None = Field(default=None, gt=0)
    appointment_date: date | None = None
    appointment_time: time | None = None
    reason: str | None = Field(default=None, max_length=1000)
    consultation_fee: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=10,
        decimal_places=2,
    )

    @field_validator("reason")
    @classmethod
    def validate_reason(cls, v: str | None) -> str | None:
        return _strip_optional(v)

    @field_validator("consultation_fee")
    @classmethod
    def validate_consultation_fee(cls, v: Decimal | None) -> Decimal | None:
        return _validate_fee(v)


class AppointmentStatusUpdate(BaseModel):
    """Payload for PATCH /api/appointments/{appointment_id}/status."""

    model_config = ConfigDict(extra="forbid")

    status: AppointmentStatus


class AppointmentResponse(BaseModel):
    """Standard appointment representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    appointment_code: str
    patient_id: int
    doctor_id: int
    appointment_date: date
    appointment_time: time
    reason: str | None = None
    consultation_fee: Decimal
    status: AppointmentStatus
    created_at: datetime
    updated_at: datetime


class AppointmentPatientSummary(BaseModel):
    """Minimal patient summary attached to appointment responses."""

    id: int
    patient_code: str
    full_name: str


class AppointmentDoctorSummary(BaseModel):
    """Minimal doctor summary attached to appointment responses."""

    id: int
    doctor_code: str
    full_name: str
    department: str
    specialization: str


class AppointmentDetailResponse(AppointmentResponse):
    """Appointment record enriched with minimal patient and doctor summaries."""

    patient: AppointmentPatientSummary
    doctor: AppointmentDoctorSummary


class AppointmentListResponse(BaseModel):
    """Paginated appointment list response."""

    items: list[AppointmentDetailResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class TodayQueueItem(BaseModel):
    """Row returned by GET /api/appointments/today."""

    id: int
    appointment_code: str
    patient_id: int
    patient_name: str
    doctor_id: int
    doctor_name: str
    appointment_date: date
    appointment_time: time
    reason: str | None = None
    consultation_fee: Decimal
    status: AppointmentStatus


class TodayQueueResponse(BaseModel):
    """Daily appointment queue wrapper."""

    date: date
    timezone_assumption: str = "server_local_date"
    items: list[TodayQueueItem]
    total: int


class PatientAppointmentsResponse(BaseModel):
    """Appointment history for a patient returned by GET /api/appointments/patient/{patient_id}."""

    patient_id: int
    patient_code: str
    items: list[AppointmentDetailResponse]
    total: int


class DoctorAppointmentsResponse(BaseModel):
    """Paginated appointments returned by GET /api/appointments/doctor/{doctor_id}."""

    doctor_id: int
    doctor_code: str
    items: list[AppointmentDetailResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
