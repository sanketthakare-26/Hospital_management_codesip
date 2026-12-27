"""Consultation Management API routes for SmartCare HMS."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_doctor
from app.models.user import User
from app.schemas.consultation import (
    ConsultationCreate,
    ConsultationDetailResponse,
    ConsultationListResponse,
    ConsultationUpdate,
)
from app.schemas.prescription import PrescriptionCreate, PrescriptionDetailResponse
from app.services import consultation_service, prescription_service

router = APIRouter(prefix="/api/consultations", tags=["Consultations"])


@router.post(
    "/",
    response_model=ConsultationDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_consultation(
    payload: ConsultationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
) -> ConsultationDetailResponse:
    """Create a consultation for an appointment assigned to the authenticated Doctor."""
    return consultation_service.create_consultation(
        db,
        current_user=current_user,
        payload=payload,
    )


@router.get("/", response_model=ConsultationListResponse)
def list_consultations(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    patient_id: int | None = Query(default=None, gt=0),
    doctor_id: int | None = Query(default=None, gt=0),
    appointment_id: int | None = Query(default=None, gt=0),
    date_from: date | None = Query(default=None),
    date_to: date | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConsultationListResponse:
    """List consultations with pagination and filters (Doctor: own only)."""
    items, total, total_pages = consultation_service.list_consultations(
        db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        patient_id=patient_id,
        doctor_id=doctor_id,
        appointment_id=appointment_id,
        date_from=date_from,
        date_to=date_to,
    )
    return ConsultationListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{consultation_id}", response_model=ConsultationDetailResponse)
def get_consultation_detail(
    consultation_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> ConsultationDetailResponse:
    """Retrieve consultation details and prescription summaries (Doctor: own only)."""
    return consultation_service.get_consultation_detail(
        db,
        current_user=current_user,
        consultation_id=consultation_id,
    )


@router.put("/{consultation_id}", response_model=ConsultationDetailResponse)
def update_consultation(
    payload: ConsultationUpdate,
    consultation_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
) -> ConsultationDetailResponse:
    """Update clinical notes and optional vitals (assigned Doctor only)."""
    return consultation_service.update_consultation(
        db,
        current_user=current_user,
        consultation_id=consultation_id,
        payload=payload,
    )


@router.post(
    "/{consultation_id}/prescriptions",
    response_model=PrescriptionDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_prescription_for_consultation(
    payload: PrescriptionCreate,
    consultation_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_doctor),
) -> PrescriptionDetailResponse:
    """Create a prescription with multiple medicines atomically (assigned Doctor only)."""
    return prescription_service.create_prescription(
        db,
        current_user=current_user,
        consultation_id=consultation_id,
        payload=payload,
    )
