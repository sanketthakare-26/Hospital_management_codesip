"""Pydantic schemas for SmartCare Prescription Management API."""

from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


def _strip_required(value: str, label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{label} must not be blank.")
    return cleaned


class PrescriptionMedicineCreate(BaseModel):
    """Medicine line item supplied when creating a prescription."""

    model_config = ConfigDict(extra="forbid")

    medicine_name: str = Field(..., min_length=1, max_length=200)
    strength: str | None = Field(default=None, max_length=80)
    dosage: str = Field(..., min_length=1, max_length=80)
    frequency: str | None = Field(default=None, max_length=80)
    duration: str | None = Field(default=None, max_length=80)
    quantity: int | None = Field(default=None, gt=0)
    instructions: str | None = Field(default=None, max_length=1000)

    @field_validator("medicine_name")
    @classmethod
    def validate_medicine_name(cls, v: str) -> str:
        return _strip_required(v, "Medicine name")

    @field_validator("dosage")
    @classmethod
    def validate_dosage(cls, v: str) -> str:
        return _strip_required(v, "Dosage")

    @field_validator("strength", "frequency", "duration", "instructions")
    @classmethod
    def validate_optional_text(cls, v: str | None) -> str | None:
        return _strip_optional(v)


class PrescriptionMedicineUpdate(BaseModel):
    """
    Medicine upsert entry for PUT /api/prescriptions/{prescription_id}.

    - If `id` is provided, updates that existing medicine row in place.
    - If `id` is omitted, appends a new medicine row to the prescription.
    - Existing medicine rows NOT listed in the payload are preserved (never silently deleted).
    """

    model_config = ConfigDict(extra="forbid")

    id: int | None = Field(default=None, gt=0)
    medicine_name: str | None = Field(default=None, min_length=1, max_length=200)
    strength: str | None = Field(default=None, max_length=80)
    dosage: str | None = Field(default=None, min_length=1, max_length=80)
    frequency: str | None = Field(default=None, max_length=80)
    duration: str | None = Field(default=None, max_length=80)
    quantity: int | None = Field(default=None, gt=0)
    instructions: str | None = Field(default=None, max_length=1000)

    @field_validator("medicine_name")
    @classmethod
    def validate_medicine_name(cls, v: str | None) -> str | None:
        return None if v is None else _strip_required(v, "Medicine name")

    @field_validator("dosage")
    @classmethod
    def validate_dosage(cls, v: str | None) -> str | None:
        return None if v is None else _strip_required(v, "Dosage")

    @field_validator("strength", "frequency", "duration", "instructions")
    @classmethod
    def validate_optional_text(cls, v: str | None) -> str | None:
        return _strip_optional(v)


class PrescriptionCreate(BaseModel):
    """
    Payload for POST /api/consultations/{consultation_id}/prescriptions.

    `consultation_id`, `patient_id`, and `doctor_id` are derived server-side
    and rejected if supplied by the client.
    """

    model_config = ConfigDict(extra="forbid")

    prescription_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)
    medicines: list[PrescriptionMedicineCreate] = Field(..., min_length=1)

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, v: str | None) -> str | None:
        return _strip_optional(v)


class PrescriptionUpdate(BaseModel):
    """
    Payload for PUT /api/prescriptions/{prescription_id} (assigned Doctor only).

    Medicine entries use upsert-by-`id` semantics: items with `id` update that
    existing row, items without `id` are appended, and unmentioned existing
    medicine records are preserved.
    """

    model_config = ConfigDict(extra="forbid")

    prescription_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)
    medicines: list[PrescriptionMedicineUpdate] | None = None

    @field_validator("notes")
    @classmethod
    def validate_notes(cls, v: str | None) -> str | None:
        return _strip_optional(v)


class PrescriptionMedicineResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    prescription_id: int
    medicine_name: str
    strength: str | None = None
    dosage: str | None = None
    frequency: str | None = None
    duration: str | None = None
    quantity: int | None = None
    instructions: str | None = None


class PrescriptionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    consultation_id: int
    patient_id: int
    doctor_id: int
    prescription_date: date
    notes: str | None = None
    created_at: datetime


class PrescriptionPatientSummary(BaseModel):
    id: int
    patient_code: str
    full_name: str


class PrescriptionDoctorSummary(BaseModel):
    id: int
    doctor_code: str
    full_name: str
    department: str
    specialization: str


class PrescriptionDetailResponse(PrescriptionResponse):
    """Full prescription including ordered medicines and minimal patient/doctor info."""

    patient: PrescriptionPatientSummary
    doctor: PrescriptionDoctorSummary
    medicines: list[PrescriptionMedicineResponse] = Field(default_factory=list)


class PrescriptionListItem(PrescriptionResponse):
    """Prescription list summary including medicine count."""

    medicine_count: int
    patient: PrescriptionPatientSummary
    doctor: PrescriptionDoctorSummary


class PrescriptionListResponse(BaseModel):
    items: list[PrescriptionListItem]
    total: int
    page: int
    page_size: int
    total_pages: int
