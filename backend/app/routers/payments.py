"""Payment History API routes for SmartCare HMS (Reception only)."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import require_reception
from app.models.invoice import PaymentStatus
from app.models.payment import PaymentMethod
from app.models.user import User
from app.schemas.billing import PaymentDetailResponse, PaymentListResponse
from app.services import billing_service

router = APIRouter(prefix="/api/payments", tags=["Billing - Payments"])


@router.get("/", response_model=PaymentListResponse)
def list_payments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    invoice_id: int | None = Query(default=None, gt=0),
    payment_method: PaymentMethod | None = Query(default=None),
    payment_status: PaymentStatus | None = Query(default=None),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> PaymentListResponse:
    """List recorded payments newest first with pagination and filters (Reception only)."""
    items, total, total_pages = billing_service.list_payments(
        db,
        page=page,
        page_size=page_size,
        invoice_id=invoice_id,
        payment_method=payment_method,
        payment_status=payment_status,
        date_from=date_from,
        date_to=date_to,
    )
    return PaymentListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{payment_id}", response_model=PaymentDetailResponse)
def get_payment_detail(
    payment_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> PaymentDetailResponse:
    """Retrieve complete payment detail with invoice number and patient summary (Reception only)."""
    return billing_service.get_payment_detail(db, payment_id)
