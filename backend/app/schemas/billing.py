"""Pydantic schemas for SmartCare Billing & Payment Management API."""

from __future__ import annotations

from datetime import date, datetime, time
from decimal import ROUND_HALF_UP, Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.models.appointment import AppointmentStatus
from app.models.invoice import PaymentStatus
from app.models.payment import PaymentMethod

TWO_PLACES = Decimal("0.01")


def quantize_money(value: Decimal) -> Decimal:
    """Round a Decimal monetary value to two decimal places using ROUND_HALF_UP."""
    return value.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _strip_optional(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    return cleaned or None


class ChargeBreakdown(BaseModel):
    """Server-computed monetary breakdown for an invoice."""

    consultation_charge: Decimal
    additional_charges: Decimal
    subtotal: Decimal
    discount: Decimal
    amount_after_discount: Decimal
    tax_amount: Decimal
    total_amount: Decimal


class InvoicePatientSummary(BaseModel):
    id: int
    patient_code: str
    full_name: str


class InvoiceDoctorSummary(BaseModel):
    id: int
    doctor_code: str
    full_name: str
    department: str
    specialization: str


class InvoiceAppointmentSummary(BaseModel):
    id: int
    appointment_code: str
    appointment_date: date
    appointment_time: time
    status: AppointmentStatus


class InvoiceCreate(BaseModel):
    """
    Payload for POST /api/invoices/.

    `invoice_number`, `doctor_id`, `total_amount`, and `payment_status` are
    computed server-side and rejected if supplied by the client.

    Tax may be supplied as `tax_rate` (percentage 0-100 applied to
    subtotal - discount) OR as a fixed `tax` amount — not both.
    """

    model_config = ConfigDict(extra="forbid")

    patient_id: int = Field(..., gt=0)
    appointment_id: int = Field(..., gt=0)
    consultation_charge: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    additional_charges: Decimal = Field(
        default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2
    )
    discount: Decimal = Field(
        default=Decimal("0.00"), ge=0, max_digits=12, decimal_places=2
    )
    tax_rate: Decimal | None = Field(
        default=None, ge=0, le=100, max_digits=5, decimal_places=2
    )
    tax: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )

    @model_validator(mode="after")
    def validate_tax_inputs(self) -> InvoiceCreate:
        if self.tax_rate is not None and self.tax is not None:
            raise ValueError("Provide either 'tax_rate' (percentage) or 'tax' (fixed amount), not both.")
        return self


class InvoiceUpdate(BaseModel):
    """
    Payload for PUT /api/invoices/{invoice_id}.

    Preserves `invoice_number`, `patient_id`, `appointment_id`, and `doctor_id`.
    Totals are always recalculated server-side.
    """

    model_config = ConfigDict(extra="forbid")

    consultation_charge: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    additional_charges: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    discount: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )
    tax_rate: Decimal | None = Field(
        default=None, ge=0, le=100, max_digits=5, decimal_places=2
    )
    tax: Decimal | None = Field(
        default=None, ge=0, max_digits=12, decimal_places=2
    )

    @model_validator(mode="after")
    def validate_tax_inputs(self) -> InvoiceUpdate:
        if self.tax_rate is not None and self.tax is not None:
            raise ValueError("Provide either 'tax_rate' (percentage) or 'tax' (fixed amount), not both.")
        return self


class PaymentCreate(BaseModel):
    """
    Payload for POST /api/invoices/{invoice_id}/payments.

    `payment_status` is set server-side and rejected if supplied by the client.
    """

    model_config = ConfigDict(extra="forbid")

    amount: Decimal = Field(..., gt=0, max_digits=12, decimal_places=2)
    payment_method: PaymentMethod
    payment_reference: str | None = Field(default=None, max_length=120)

    @field_validator("payment_reference")
    @classmethod
    def validate_reference(cls, v: str | None) -> str | None:
        return _strip_optional(v)


class PaymentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_id: int
    amount: Decimal
    payment_method: PaymentMethod
    payment_reference: str | None = None
    payment_date: datetime
    payment_status: PaymentStatus
    created_at: datetime


class PaymentCreateResponse(PaymentResponse):
    """Payment creation response enriched with updated invoice balance summary."""

    invoice_number: str
    invoice_payment_status: PaymentStatus
    invoice_total_amount: Decimal
    paid_amount: Decimal
    outstanding_balance: Decimal


class PaymentDetailResponse(PaymentResponse):
    """Detailed payment including associated invoice number and patient summary."""

    invoice_number: str
    patient: InvoicePatientSummary


class PaymentListResponse(BaseModel):
    items: list[PaymentDetailResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class InvoiceResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    invoice_number: str
    patient_id: int
    appointment_id: int
    doctor_id: int
    consultation_charge: Decimal
    additional_charges: Decimal
    discount: Decimal
    tax: Decimal
    total_amount: Decimal
    payment_status: PaymentStatus
    created_at: datetime
    updated_at: datetime


class InvoiceSummaryItem(InvoiceResponse):
    """Invoice list item with paid/outstanding balance and minimal summaries."""

    paid_amount: Decimal
    outstanding_balance: Decimal
    patient: InvoicePatientSummary
    doctor: InvoiceDoctorSummary
    appointment: InvoiceAppointmentSummary


class InvoiceDetailResponse(InvoiceSummaryItem):
    """Complete invoice detail with charge breakdown and associated payments."""

    charge_breakdown: ChargeBreakdown
    payments: list[PaymentResponse] = Field(default_factory=list)


class InvoiceListResponse(BaseModel):
    items: list[InvoiceSummaryItem]
    total: int
    page: int
    page_size: int
    total_pages: int


class PatientInvoiceItem(BaseModel):
    id: int
    invoice_number: str
    appointment_id: int
    appointment_code: str
    appointment_date: date
    created_at: datetime
    total_amount: Decimal
    paid_amount: Decimal
    outstanding_balance: Decimal
    payment_status: PaymentStatus


class PatientInvoiceListResponse(BaseModel):
    patient_id: int
    patient_code: str
    items: list[PatientInvoiceItem]
    total: int
    page: int
    page_size: int
    total_pages: int
