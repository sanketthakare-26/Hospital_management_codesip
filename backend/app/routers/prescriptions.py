"""Prescription Management API routes for SmartCare HMS."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_doctor
from app.models.user import User
from app.schemas.prescription import (
    PrescriptionDetailResponse,
    PrescriptionListResponse,
    PrescriptionUpdate,
)
from app.services import prescription_service

router = APIRouter(prefix="/api/prescriptions", tags=["Prescriptions"])


@router.get("/", response_model=PrescriptionListResponse)
def list_prescriptions(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    patient_id: int | None = Query(default=None, gt=0),
    doctor_id: int | None = Query(default=None, gt=0),
    consultation_id: int | None = Query(default=None, gt=0),
    prescription_date: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PrescriptionListResponse:
    """List prescriptions with pagination, filters, and medicine counts (Doctor: own only)."""
    items, total, total_pages = prescription_service.list_prescriptions(
        db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        patient_id=patient_id,
        doctor_id=doctor_id,
        consultation_id=consultation_id,
        prescription_date=prescription_date,
    )
    return PrescriptionListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{prescription_id}", response_model=PrescriptionDetailResponse)
def get_prescription_detail(
    prescription_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PrescriptionDetailResponse:
    """Retrieve complete prescription details and ordered medicines (Doctor: own only)."""
    return prescription_service.get_prescription_detail(
        db,
        current_user=current_user,
        prescription_id=prescription_id,
    )


@router.put("/{prescription_id}", response_model=PrescriptionDetailResponse)
def update_prescription(
    payload: PrescriptionUpdate,
    prescription_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
) -> PrescriptionDetailResponse:
    """
    Update prescription notes/date and upsert medicine entries (assigned Doctor only).

    Medicine entries use upsert-by-`id` semantics: items with `id` update that
    existing row, items without `id` append new rows, and omitted existing rows
    are preserved intact.
    """
    return prescription_service.update_prescription(
        db,
        current_user=current_user,
        prescription_id=prescription_id,
        payload=payload,
    )
