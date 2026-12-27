"""Patient Management API routes for SmartCare HMS."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Path, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_reception
from app.models.user import User
from app.schemas.billing import PatientInvoiceListResponse
from app.schemas.consultation import PatientConsultationListResponse
from app.schemas.patient import (
    PatientAppointmentHistoryResponse,
    PatientCreate,
    PatientDetailResponse,
    PatientListResponse,
    PatientResponse,
    PatientStatusUpdate,
    PatientUpdate,
)
from app.services import billing_service, consultation_service, patient_service

router = APIRouter(prefix="/api/patients", tags=["Patients"])


@router.post(
    "/",
    response_model=PatientResponse,
    status_code=status.HTTP_201_CREATED,
)
def register_patient(
    payload: PatientCreate,
    response: Response,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> PatientResponse:
    """Register a new patient (Reception only) with an auto-generated patient_code."""
    patient, warning = patient_service.create_patient(db, payload)
    if warning:
        response.headers["X-Warning"] = warning
    return PatientResponse.model_validate(patient)


@router.get("/", response_model=PatientListResponse)
def list_patients(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=150),
    gender: str | None = Query(default=None, max_length=20),
    is_active: bool | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PatientListResponse:
    """List patients with pagination, search, and filters (role-scoped for Doctors)."""
    items, total, total_pages = patient_service.list_patients(
        db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        search=search,
        gender=gender,
        is_active=is_active,
    )
    return PatientListResponse(
        items=[PatientResponse.model_validate(p) for p in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{patient_id}", response_model=PatientDetailResponse)
def get_patient_detail(
    patient_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PatientDetailResponse:
    """Retrieve details for a single patient (role-scoped for Doctors)."""
    patient, total_appointments = patient_service.get_patient_detail(
        db,
        current_user=current_user,
        patient_id=patient_id,
    )
    data = PatientResponse.model_validate(patient).model_dump()
    return PatientDetailResponse(**data, total_appointments=total_appointments)


@router.put("/{patient_id}", response_model=PatientResponse)
def update_patient(
    payload: PatientUpdate,
    patient_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> PatientResponse:
    """Update patient details while preserving id and patient_code (Reception only)."""
    patient = patient_service.update_patient(db, patient_id=patient_id, payload=payload)
    return PatientResponse.model_validate(patient)


@router.patch("/{patient_id}/status", response_model=PatientResponse)
def toggle_patient_status(
    payload: PatientStatusUpdate,
    patient_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> PatientResponse:
    """Activate or deactivate a patient without deleting historical records (Reception only)."""
    patient = patient_service.update_patient_status(
        db,
        patient_id=patient_id,
        is_active=payload.is_active,
    )
    return PatientResponse.model_validate(patient)


@router.get("/{patient_id}/appointments", response_model=PatientAppointmentHistoryResponse)
def get_patient_appointments(
    patient_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PatientAppointmentHistoryResponse:
    """Retrieve appointment history for a patient (role-scoped for Doctors)."""
    patient, items = patient_service.get_patient_appointment_history(
        db,
        current_user=current_user,
        patient_id=patient_id,
    )
    return PatientAppointmentHistoryResponse(
        patient_id=patient.id,
        patient_code=patient.patient_code,
        items=items,
        total=len(items),
    )


@router.get("/{patient_id}/consultations", response_model=PatientConsultationListResponse)
def get_patient_consultations(
    patient_id: int = Path(..., gt=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PatientConsultationListResponse:
    """Retrieve paginated consultation history for a patient (role-scoped for Doctors)."""
    patient, items, total, total_pages = consultation_service.get_patient_consultations(
        db,
        current_user=current_user,
        patient_id=patient_id,
        page=page,
        page_size=page_size,
    )
    return PatientConsultationListResponse(
        patient_id=patient.id,
        patient_code=patient.patient_code,
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{patient_id}/invoices", response_model=PatientInvoiceListResponse)
def get_patient_invoices(
    patient_id: int = Path(..., gt=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> PatientInvoiceListResponse:
    """Retrieve paginated billing history for a patient (Reception only)."""
    patient, items, total, total_pages = billing_service.get_patient_invoices(
        db,
        patient_id=patient_id,
        page=page,
        page_size=page_size,
    )
    return PatientInvoiceListResponse(
        patient_id=patient.id,
        patient_code=patient.patient_code,
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
