"""Invoice Management API routes for SmartCare HMS (Reception only)."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_reception
from app.models.invoice import PaymentStatus
from app.models.user import User
from app.schemas.billing import (
    InvoiceCreate,
    InvoiceDetailResponse,
    InvoiceListResponse,
    InvoiceUpdate,
    PaymentCreate,
    PaymentCreateResponse,
)
from app.services import billing_service

router = APIRouter(prefix="/api/invoices", tags=["Billing - Invoices"])


@router.post(
    "/",
    response_model=InvoiceDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_invoice(
    payload: InvoiceCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> InvoiceDetailResponse:
    """Create one invoice for an appointment with backend Decimal calculation (Reception only)."""
    return billing_service.create_invoice(db, payload)


@router.get("/", response_model=InvoiceListResponse)
def list_invoices(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=150),
    payment_status: PaymentStatus | None = Query(default=None),
    patient_id: int | None = Query(default=None, gt=0),
    doctor_id: int | None = Query(default=None, gt=0),
    appointment_id: int | None = Query(default=None, gt=0),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> InvoiceListResponse:
    """List invoices newest first with pagination, search, and filters (Reception only)."""
    items, total, total_pages = billing_service.list_invoices(
        db,
        page=page,
        page_size=page_size,
        search=search,
        payment_status=payment_status,
        patient_id=patient_id,
        doctor_id=doctor_id,
        appointment_id=appointment_id,
        date_from=date_from,
        date_to=date_to,
    )
    return InvoiceListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{invoice_id}", response_model=InvoiceDetailResponse)
def get_invoice_detail(
    invoice_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> InvoiceDetailResponse:
    """Retrieve complete invoice details, breakdown, and payments (Reception only)."""
    return billing_service.get_invoice_detail(db, invoice_id)


@router.put("/{invoice_id}", response_model=InvoiceDetailResponse)
def update_invoice(
    payload: InvoiceUpdate,
    invoice_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> InvoiceDetailResponse:
    """Update editable invoice charges and recalculate total server-side (Reception only)."""
    return billing_service.update_invoice(db, invoice_id=invoice_id, payload=payload)


@router.post(
    "/{invoice_id}/payments",
    response_model=PaymentCreateResponse,
    status_code=status.HTTP_201_CREATED,
)
def record_invoice_payment(
    payload: PaymentCreate,
    invoice_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> PaymentCreateResponse:
    """Record a CASH or ONLINE payment atomically against an invoice (Reception only)."""
    return billing_service.record_payment(db, invoice_id=invoice_id, payload=payload)
