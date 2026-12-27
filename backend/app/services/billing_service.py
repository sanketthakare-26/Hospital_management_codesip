"""Centralized billing, tax calculation, invoice, and payment service.

Design notes:
- All monetary arithmetic uses `Decimal` quantized to 2 decimals (`ROUND_HALF_UP`).
- Tax calculation: if `tax_rate` (0-100%) is provided, `tax_amount` is calculated
  on `amount_after_discount` (`subtotal - discount`). If fixed `tax` is provided,
  that exact amount is stored in `invoices.tax`.
- Status values reuse the existing Prompt 17 `PaymentStatus` enum:
  - `PENDING` (equivalent to UNPAID): paid_amount == 0 and total_amount > 0
  - `PARTIAL` (equivalent to PARTIALLY_PAID): 0 < paid_amount < total_amount
  - `PAID`: paid_amount == total_amount (including zero-total invoices)
  Preserves existing DB CHECK constraints and frontend compatibility.
- Billing an appointment BEFORE consultation exists is explicitly permitted.
- Payment records are immutable (no delete/edit endpoints). Refunds/reversals
  are reserved for a future phase.
- Payment recording here is local bookkeeping only (no external gateway calls).
"""

from __future__ import annotations

import math
from datetime import date, datetime, time
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models import Appointment, Invoice, Patient, Payment, PaymentMethod, PaymentStatus
from app.schemas.billing import (
    ChargeBreakdown,
    InvoiceAppointmentSummary,
    InvoiceCreate,
    InvoiceDetailResponse,
    InvoiceDoctorSummary,
    InvoiceSummaryItem,
    InvoiceUpdate,
    PatientInvoiceItem,
    PaymentCreate,
    PaymentCreateResponse,
    PaymentDetailResponse,
    PaymentResponse,
    quantize_money,
)

MAX_CODE_RETRIES = 5
ZERO = Decimal("0.00")


def calculate_invoice_totals(
    *,
    consultation_charge: Decimal,
    additional_charges: Decimal,
    discount: Decimal,
    tax_rate: Decimal | None = None,
    fixed_tax: Decimal | None = None,
) -> ChargeBreakdown:
    """Pure Decimal calculation of subtotal, discount, tax, and final invoice total."""
    consult = quantize_money(consultation_charge)
    additional = quantize_money(additional_charges)
    disc = quantize_money(discount)

    if consult < ZERO or additional < ZERO or disc < ZERO:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Charges and discount must not be negative.",
        )

    subtotal = quantize_money(consult + additional)
    if disc > subtotal:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Discount cannot exceed the subtotal (consultation + additional charges).",
        )

    amount_after_discount = quantize_money(subtotal - disc)

    if tax_rate is not None:
        if tax_rate < ZERO or tax_rate > Decimal("100"):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="tax_rate must be between 0 and 100.",
            )
        tax_amount = quantize_money(amount_after_discount * tax_rate / Decimal("100"))
    elif fixed_tax is not None:
        tax_amount = quantize_money(fixed_tax)
        if tax_amount < ZERO:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Tax amount must not be negative.",
            )
    else:
        tax_amount = ZERO

    total_amount = quantize_money(amount_after_discount + tax_amount)
    return ChargeBreakdown(
        consultation_charge=consult,
        additional_charges=additional,
        subtotal=subtotal,
        discount=disc,
        amount_after_discount=amount_after_discount,
        tax_amount=tax_amount,
        total_amount=total_amount,
    )


def compute_payment_status(total_amount: Decimal, paid_amount: Decimal) -> PaymentStatus:
    """Compute invoice status from Decimal totals (using existing enum values)."""
    total = quantize_money(total_amount)
    paid = quantize_money(paid_amount)
    if total == ZERO or paid >= total:
        return PaymentStatus.PAID
    if paid > ZERO:
        return PaymentStatus.PARTIAL
    return PaymentStatus.PENDING


def _sum_paid(payments: list[Payment]) -> Decimal:
    total = sum(
        (p.amount for p in payments if p.payment_status == PaymentStatus.PAID),
        ZERO,
    )
    return quantize_money(total)


def _next_invoice_number(db: Session, year: int) -> str:
    """Generate sequential `INV-YYYY-XXXX` using row locking inside the active transaction."""
    prefix = f"INV-{year}-"
    last_number = db.scalar(
        select(Invoice.invoice_number)
        .where(Invoice.invoice_number.like(f"{prefix}%"))
        .order_by(Invoice.id.desc())
        .limit(1)
        .with_for_update()
    )
    if last_number is None:
        return f"{prefix}0001"
    try:
        seq = int(last_number.split("-")[-1]) + 1
    except ValueError:
        seq = 1
    return f"{prefix}{seq:04d}"


def _build_summary(inv: Invoice) -> InvoiceSummaryItem:
    paid = _sum_paid(inv.payments)
    outstanding = quantize_money(max(inv.total_amount - paid, ZERO))
    return InvoiceSummaryItem(
        id=inv.id,
        invoice_number=inv.invoice_number,
        patient_id=inv.patient_id,
        appointment_id=inv.appointment_id,
        doctor_id=inv.doctor_id,
        consultation_charge=inv.consultation_charge,
        additional_charges=inv.additional_charges,
        discount=inv.discount,
        tax=inv.tax,
        total_amount=inv.total_amount,
        payment_status=inv.payment_status,
        created_at=inv.created_at,
        updated_at=inv.updated_at,
        paid_amount=paid,
        outstanding_balance=outstanding,
        patient={
            "id": inv.patient.id,
            "patient_code": inv.patient.patient_code,
            "full_name": inv.patient.full_name,
        },
        doctor={
            "id": inv.doctor.id,
            "doctor_code": inv.doctor.doctor_code,
            "full_name": inv.doctor.full_name,
            "department": inv.doctor.department,
            "specialization": inv.doctor.specialization,
        },
        appointment=InvoiceAppointmentSummary(
            id=inv.appointment.id,
            appointment_code=inv.appointment.appointment_code,
            appointment_date=inv.appointment.appointment_date,
            appointment_time=inv.appointment.appointment_time,
            status=inv.appointment.status,
        ),
    )


def _build_detail(inv: Invoice) -> InvoiceDetailResponse:
    summary = _build_summary(inv)
    subtotal = quantize_money(inv.consultation_charge + inv.additional_charges)
    after_discount = quantize_money(subtotal - inv.discount)
    ordered_payments = sorted(inv.payments, key=lambda p: (p.payment_date, p.id), reverse=True)
    return InvoiceDetailResponse(
        **summary.model_dump(),
        charge_breakdown=ChargeBreakdown(
            consultation_charge=inv.consultation_charge,
            additional_charges=inv.additional_charges,
            subtotal=subtotal,
            discount=inv.discount,
            amount_after_discount=after_discount,
            tax_amount=inv.tax,
            total_amount=inv.total_amount,
        ),
        payments=[PaymentResponse.model_validate(p) for p in ordered_payments],
    )


def get_invoice_or_404(db: Session, invoice_id: int) -> Invoice:
    inv = db.scalar(
        select(Invoice)
        .options(
            joinedload(Invoice.patient),
            joinedload(Invoice.doctor),
            joinedload(Invoice.appointment),
            joinedload(Invoice.payments),
        )
        .where(Invoice.id == invoice_id)
    )
    if inv is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Invoice record not found.",
        )
    return inv


def create_invoice(db: Session, payload: InvoiceCreate) -> InvoiceDetailResponse:
    """Create one invoice per appointment with server-side Decimal calculation."""
    year = date.today().year
    for attempt in range(MAX_CODE_RETRIES):
        try:
            patient = db.get(Patient, payload.patient_id)
            if patient is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Patient record not found.",
                )
            if not patient.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Cannot create an invoice for an inactive patient.",
                )

            appt = db.scalar(
                select(Appointment)
                .options(joinedload(Appointment.doctor))
                .where(Appointment.id == payload.appointment_id)
                .with_for_update()
            )
            if appt is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Appointment record not found.",
                )
            if appt.patient_id != patient.id:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Appointment does not belong to the specified patient.",
                )
            if appt.doctor is None:
                raise HTTPException(
                    status_code=status.HTTP_404_NOT_FOUND,
                    detail="Doctor associated with this appointment was not found.",
                )

            existing = db.scalar(
                select(Invoice.invoice_number)
                .where(Invoice.appointment_id == appt.id)
                .limit(1)
            )
            if existing is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"An invoice already exists for this appointment ({existing}).",
                )

            consult_charge = (
                payload.consultation_charge
                if payload.consultation_charge is not None
                else appt.consultation_fee
            )
            breakdown = calculate_invoice_totals(
                consultation_charge=consult_charge,
                additional_charges=payload.additional_charges,
                discount=payload.discount,
                tax_rate=payload.tax_rate,
                fixed_tax=payload.tax,
            )

            inv = Invoice(
                invoice_number=_next_invoice_number(db, year),
                patient_id=appt.patient_id,
                appointment_id=appt.id,
                doctor_id=appt.doctor_id,
                consultation_charge=breakdown.consultation_charge,
                additional_charges=breakdown.additional_charges,
                discount=breakdown.discount,
                tax=breakdown.tax_amount,
                total_amount=breakdown.total_amount,
                payment_status=compute_payment_status(breakdown.total_amount, ZERO),
            )
            db.add(inv)
            db.commit()
            return _build_detail(get_invoice_or_404(db, inv.id))
        except HTTPException:
            db.rollback()
            raise
        except IntegrityError as exc:
            db.rollback()
            err_text = str(getattr(exc, "orig", exc)).lower()
            if "appointment_id" in err_text:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="An invoice already exists for this appointment.",
                )
            if attempt == MAX_CODE_RETRIES - 1:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Could not generate a unique invoice number due to concurrent updates.",
                )

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Could not create invoice.",
    )


def list_invoices(
    db: Session,
    *,
    page: int,
    page_size: int,
    search: str | None = None,
    payment_status: PaymentStatus | None = None,
    patient_id: int | None = None,
    doctor_id: int | None = None,
    appointment_id: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> tuple[list[InvoiceSummaryItem], int, int]:
    """Return filtered, paginated invoices ordered newest first."""
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="date_from cannot be after date_to.",
        )

    stmt = select(Invoice).join(Patient, Invoice.patient_id == Patient.id)
    if payment_status is not None:
        stmt = stmt.where(Invoice.payment_status == payment_status)
    if patient_id is not None:
        stmt = stmt.where(Invoice.patient_id == patient_id)
    if doctor_id is not None:
        stmt = stmt.where(Invoice.doctor_id == doctor_id)
    if appointment_id is not None:
        stmt = stmt.where(Invoice.appointment_id == appointment_id)
    if date_from is not None:
        stmt = stmt.where(Invoice.created_at >= datetime.combine(date_from, time.min))
    if date_to is not None:
        stmt = stmt.where(Invoice.created_at <= datetime.combine(date_to, time.max))
    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Invoice.invoice_number.ilike(pattern),
                Patient.full_name.ilike(pattern),
                Patient.patient_code.ilike(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(
            joinedload(Invoice.patient),
            joinedload(Invoice.doctor),
            joinedload(Invoice.appointment),
            joinedload(Invoice.payments),
        )
        .order_by(Invoice.created_at.desc(), Invoice.id.desc())
        .offset(offset)
        .limit(page_size)
    ).unique().all()
    return [_build_summary(inv) for inv in rows], total, total_pages


def get_invoice_detail(db: Session, invoice_id: int) -> InvoiceDetailResponse:
    return _build_detail(get_invoice_or_404(db, invoice_id))


def update_invoice(db: Session, *, invoice_id: int, payload: InvoiceUpdate) -> InvoiceDetailResponse:
    """
    Update editable charge fields on an invoice while protecting payment history.

    Rules:
    - `PAID` and `VOID` invoices cannot be modified (`409`).
    - New total must not fall below already recorded successful payments (`409`).
    - Existing payment records are never modified; invoice status is recomputed.
    """
    fields = payload.model_fields_set
    if not fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    for fname in ("consultation_charge", "additional_charges", "discount"):
        if fname in fields and getattr(payload, fname) is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{fname} cannot be null.",
            )

    try:
        inv = db.scalar(select(Invoice).where(Invoice.id == invoice_id).with_for_update())
        if inv is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invoice record not found.",
            )
        if inv.payment_status in (PaymentStatus.PAID, PaymentStatus.VOID):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Cannot modify an invoice with status '{inv.payment_status.value}'.",
            )

        consult = (
            payload.consultation_charge
            if "consultation_charge" in fields
            else inv.consultation_charge
        )
        additional = (
            payload.additional_charges
            if "additional_charges" in fields
            else inv.additional_charges
        )
        discount = payload.discount if "discount" in fields else inv.discount

        if "tax_rate" in fields and payload.tax_rate is not None:
            tax_rate = payload.tax_rate
            fixed_tax = None
        elif "tax" in fields:
            tax_rate = None
            fixed_tax = payload.tax if payload.tax is not None else ZERO
        else:
            tax_rate = None
            fixed_tax = inv.tax

        breakdown = calculate_invoice_totals(
            consultation_charge=consult,  # type: ignore[arg-type]
            additional_charges=additional,  # type: ignore[arg-type]
            discount=discount,  # type: ignore[arg-type]
            tax_rate=tax_rate,
            fixed_tax=fixed_tax,
        )

        paid_amount = quantize_money(
            db.scalar(
                select(func.coalesce(func.sum(Payment.amount), ZERO)).where(
                    Payment.invoice_id == inv.id,
                    Payment.payment_status == PaymentStatus.PAID,
                )
            )
            or ZERO
        )
        if breakdown.total_amount < paid_amount:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=(
                    f"Updated total ({breakdown.total_amount}) cannot be less than "
                    f"already recorded successful payments ({paid_amount})."
                ),
            )

        inv.consultation_charge = breakdown.consultation_charge
        inv.additional_charges = breakdown.additional_charges
        inv.discount = breakdown.discount
        inv.tax = breakdown.tax_amount
        inv.total_amount = breakdown.total_amount
        inv.payment_status = compute_payment_status(breakdown.total_amount, paid_amount)

        db.commit()
        return _build_detail(get_invoice_or_404(db, inv.id))
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


def record_payment(
    db: Session,
    *,
    invoice_id: int,
    payload: PaymentCreate,
) -> PaymentCreateResponse:
    """
    Record a CASH or ONLINE payment and recalculate invoice status atomically.

    Locks the invoice row (`SELECT ... FOR UPDATE`) to prevent concurrent overpayments.
    Rejects duplicate non-blank `payment_reference` values with HTTP 409.
    """
    try:
        inv = db.scalar(select(Invoice).where(Invoice.id == invoice_id).with_for_update())
        if inv is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Invoice record not found.",
            )
        if inv.payment_status == PaymentStatus.VOID:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Cannot record payments against a VOID invoice.",
            )

        if payload.payment_reference is not None:
            dup_ref = db.scalar(
                select(Payment.id)
                .where(func.lower(Payment.payment_reference) == payload.payment_reference.lower())
                .limit(1)
            )
            if dup_ref is not None:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A payment with this payment reference has already been recorded.",
                )

        paid_before = quantize_money(
            db.scalar(
                select(func.coalesce(func.sum(Payment.amount), ZERO)).where(
                    Payment.invoice_id == inv.id,
                    Payment.payment_status == PaymentStatus.PAID,
                )
            )
            or ZERO
        )
        outstanding_before = quantize_money(inv.total_amount - paid_before)
        if outstanding_before <= ZERO:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Invoice is already fully paid.",
            )

        amount = quantize_money(payload.amount)
        if amount > outstanding_before:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Payment amount ({amount}) exceeds outstanding invoice balance "
                    f"({outstanding_before})."
                ),
            )

        payment = Payment(
            invoice_id=inv.id,
            amount=amount,
            payment_method=payload.payment_method,
            payment_reference=payload.payment_reference,
            payment_status=PaymentStatus.PAID,
        )
        db.add(payment)

        paid_after = quantize_money(paid_before + amount)
        outstanding_after = quantize_money(inv.total_amount - paid_after)
        inv.payment_status = compute_payment_status(inv.total_amount, paid_after)

        db.commit()
        db.refresh(payment)
        return PaymentCreateResponse(
            id=payment.id,
            invoice_id=payment.invoice_id,
            amount=payment.amount,
            payment_method=payment.payment_method,
            payment_reference=payment.payment_reference,
            payment_date=payment.payment_date,
            payment_status=payment.payment_status,
            created_at=payment.created_at,
            invoice_number=inv.invoice_number,
            invoice_payment_status=inv.payment_status,
            invoice_total_amount=inv.total_amount,
            paid_amount=paid_after,
            outstanding_balance=outstanding_after,
        )
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


def list_payments(
    db: Session,
    *,
    page: int,
    page_size: int,
    invoice_id: int | None = None,
    payment_method: PaymentMethod | None = None,
    payment_status: PaymentStatus | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> tuple[list[PaymentDetailResponse], int, int]:
    """Return filtered, paginated payments ordered newest first."""
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="date_from cannot be after date_to.",
        )

    stmt = select(Payment)
    if invoice_id is not None:
        stmt = stmt.where(Payment.invoice_id == invoice_id)
    if payment_method is not None:
        stmt = stmt.where(Payment.payment_method == payment_method)
    if payment_status is not None:
        stmt = stmt.where(Payment.payment_status == payment_status)
    if date_from is not None:
        stmt = stmt.where(Payment.payment_date >= datetime.combine(date_from, time.min))
    if date_to is not None:
        stmt = stmt.where(Payment.payment_date <= datetime.combine(date_to, time.max))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(joinedload(Payment.invoice).joinedload(Invoice.patient))
        .order_by(Payment.payment_date.desc(), Payment.id.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    items = [
        PaymentDetailResponse(
            id=p.id,
            invoice_id=p.invoice_id,
            amount=p.amount,
            payment_method=p.payment_method,
            payment_reference=p.payment_reference,
            payment_date=p.payment_date,
            payment_status=p.payment_status,
            created_at=p.created_at,
            invoice_number=p.invoice.invoice_number,
            patient={
                "id": p.invoice.patient.id,
                "patient_code": p.invoice.patient.patient_code,
                "full_name": p.invoice.patient.full_name,
            },
        )
        for p in rows
    ]
    return items, total, total_pages


def get_payment_detail(db: Session, payment_id: int) -> PaymentDetailResponse:
    p = db.scalar(
        select(Payment)
        .options(joinedload(Payment.invoice).joinedload(Invoice.patient))
        .where(Payment.id == payment_id)
    )
    if p is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment record not found.",
        )
    return PaymentDetailResponse(
        id=p.id,
        invoice_id=p.invoice_id,
        amount=p.amount,
        payment_method=p.payment_method,
        payment_reference=p.payment_reference,
        payment_date=p.payment_date,
        payment_status=p.payment_status,
        created_at=p.created_at,
        invoice_number=p.invoice.invoice_number,
        patient={
            "id": p.invoice.patient.id,
            "patient_code": p.invoice.patient.patient_code,
            "full_name": p.invoice.patient.full_name,
        },
    )


def get_patient_invoices(
    db: Session,
    *,
    patient_id: int,
    page: int,
    page_size: int,
) -> tuple[Patient, list[PatientInvoiceItem], int, int]:
    """Return paginated billing history for a patient (Reception only)."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient record not found.",
        )

    stmt = select(Invoice).where(Invoice.patient_id == patient.id)
    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(joinedload(Invoice.appointment), joinedload(Invoice.payments))
        .order_by(Invoice.created_at.desc(), Invoice.id.desc())
        .offset(offset)
        .limit(page_size)
    ).unique().all()

    items = []
    for inv in rows:
        paid = _sum_paid(inv.payments)
        outstanding = quantize_money(max(inv.total_amount - paid, ZERO))
        items.append(
            PatientInvoiceItem(
                id=inv.id,
                invoice_number=inv.invoice_number,
                appointment_id=inv.appointment_id,
                appointment_code=inv.appointment.appointment_code,
                appointment_date=inv.appointment.appointment_date,
                created_at=inv.created_at,
                total_amount=inv.total_amount,
                paid_amount=paid,
                outstanding_balance=outstanding,
                payment_status=inv.payment_status,
            )
        )
    return patient, items, total, total_pages
