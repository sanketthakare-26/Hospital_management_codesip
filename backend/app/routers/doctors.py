"""Doctor Management API routes for SmartCare HMS."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_reception
from app.models.user import User
from app.schemas.doctor import (
    DoctorAppointmentListResponse,
    DoctorCreate,
    DoctorDashboardResponse,
    DoctorDetailResponse,
    DoctorListResponse,
    DoctorResponse,
    DoctorStatusUpdate,
    DoctorUpdate,
)
from app.services import doctor_service

router = APIRouter(prefix="/api/doctors", tags=["Doctors"])


@router.post(
    "/",
    response_model=DoctorResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_doctor(
    payload: DoctorCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> DoctorResponse:
    """Register a new doctor with an auto-generated doctor_code (Reception only)."""
    doctor = doctor_service.create_doctor(db, payload)
    return DoctorResponse.model_validate(doctor)


@router.get("/", response_model=DoctorListResponse)
def list_doctors(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=150),
    specialization: str | None = Query(default=None, max_length=120),
    department: str | None = Query(default=None, max_length=120),
    is_active: bool | None = Query(default=None),
    db: Session = Depends(get_db),
    _current_user: User = Depends(get_current_user),
) -> DoctorListResponse:
    """List doctor directory with pagination, search, and filters (authenticated users)."""
    items, total, total_pages = doctor_service.list_doctors(
        db,
        page=page,
        page_size=page_size,
        search=search,
        specialization=specialization,
        department=department,
        is_active=is_active,
    )
    return DoctorListResponse(
        items=[DoctorResponse.model_validate(d) for d in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{doctor_id}", response_model=DoctorDetailResponse)
def get_doctor_detail(
    doctor_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DoctorDetailResponse:
    """Get doctor profile (Reception: any; Doctor: own profile only)."""
    doctor, total_appointments, has_login = doctor_service.get_doctor_detail(
        db,
        current_user=current_user,
        doctor_id=doctor_id,
    )
    data = DoctorResponse.model_validate(doctor).model_dump()
    return DoctorDetailResponse(
        **data,
        total_appointments=total_appointments,
        has_login_account=has_login,
    )


@router.put("/{doctor_id}", response_model=DoctorResponse)
def update_doctor(
    payload: DoctorUpdate,
    doctor_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> DoctorResponse:
    """Update doctor details while preserving id and doctor_code (Reception only)."""
    doctor = doctor_service.update_doctor(db, doctor_id=doctor_id, payload=payload)
    return DoctorResponse.model_validate(doctor)


@router.patch("/{doctor_id}/status", response_model=DoctorResponse)
def toggle_doctor_status(
    payload: DoctorStatusUpdate,
    doctor_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> DoctorResponse:
    """Activate or deactivate a doctor without deleting linked history (Reception only)."""
    doctor = doctor_service.update_doctor_status(
        db,
        doctor_id=doctor_id,
        is_active=payload.is_active,
    )
    return DoctorResponse.model_validate(doctor)


@router.get("/{doctor_id}/appointments", response_model=DoctorAppointmentListResponse)
def get_doctor_appointments(
    doctor_id: int = Path(..., gt=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DoctorAppointmentListResponse:
    """List paginated appointments for a doctor (Reception: any; Doctor: own only)."""
    doctor, items, total, total_pages = doctor_service.get_doctor_appointments(
        db,
        current_user=current_user,
        doctor_id=doctor_id,
        page=page,
        page_size=page_size,
    )
    return DoctorAppointmentListResponse(
        doctor_id=doctor.id,
        doctor_code=doctor.doctor_code,
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{doctor_id}/dashboard", response_model=DoctorDashboardResponse)
def get_doctor_dashboard(
    doctor_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DoctorDashboardResponse:
    """
    Get today's summary counts for a doctor (Reception: any; Doctor: own only).

    Uses server local calendar date (`date.today()`).
    """
    return doctor_service.get_doctor_dashboard(
        db,
        current_user=current_user,
        doctor_id=doctor_id,
    )
