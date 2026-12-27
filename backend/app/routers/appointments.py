"""Appointment Management API routes for SmartCare HMS."""

from __future__ import annotations

from datetime import date

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.dependencies.auth import get_current_user, require_reception
from app.models.appointment import AppointmentStatus
from app.models.user import User
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentDetailResponse,
    AppointmentListResponse,
    AppointmentStatusUpdate,
    AppointmentUpdate,
    DoctorAppointmentsResponse,
    PatientAppointmentsResponse,
    TodayQueueResponse,
)
from app.services import appointment_service

router = APIRouter(prefix="/api/appointments", tags=["Appointments"])


@router.post(
    "/",
    response_model=AppointmentDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def book_appointment(
    payload: AppointmentCreate,
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> AppointmentDetailResponse:
    """Book a new appointment for an existing active patient and doctor (Reception only)."""
    appt = appointment_service.create_appointment(db, payload)
    return appointment_service._to_detail(appt)


@router.get("/", response_model=AppointmentListResponse)
def list_appointments(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=150),
    appointment_date: date | None = Query(default=None),
    doctor_id: int | None = Query(default=None, gt=0),
    patient_id: int | None = Query(default=None, gt=0),
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AppointmentListResponse:
    """List appointments with pagination, search, and filters (role-scoped for Doctors)."""
    items, total, total_pages = appointment_service.list_appointments(
        db,
        current_user=current_user,
        page=page,
        page_size=page_size,
        search=search,
        appointment_date=appointment_date,
        doctor_id=doctor_id,
        patient_id=patient_id,
        status_filter=status_filter,
    )
    return AppointmentListResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


# NOTE: Static / prefixed routes must be registered BEFORE /{appointment_id}.
@router.get("/today", response_model=TodayQueueResponse)
def get_today_queue(
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> TodayQueueResponse:
    """
    Return today's appointment queue sorted by appointment time.

    Uses server local calendar date (`date.today()`).
    """
    today, items = appointment_service.get_today_queue(
        db,
        current_user=current_user,
        status_filter=status_filter,
    )
    return TodayQueueResponse(
        date=today,
        timezone_assumption="server_local_date",
        items=items,
        total=len(items),
    )


@router.get("/patient/{patient_id}", response_model=PatientAppointmentsResponse)
def get_patient_appointments(
    patient_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> PatientAppointmentsResponse:
    """Return appointment history for a patient (role-scoped for Doctors)."""
    patient, items = appointment_service.get_appointments_for_patient(
        db,
        current_user=current_user,
        patient_id=patient_id,
    )
    return PatientAppointmentsResponse(
        patient_id=patient.id,
        patient_code=patient.patient_code,
        items=items,
        total=len(items),
    )


@router.get("/doctor/{doctor_id}", response_model=DoctorAppointmentsResponse)
def get_doctor_appointments(
    doctor_id: int = Path(..., gt=0),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    status_filter: AppointmentStatus | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> DoctorAppointmentsResponse:
    """Return paginated appointments for a doctor (Doctor: own only)."""
    doctor, items, total, total_pages = appointment_service.get_appointments_for_doctor(
        db,
        current_user=current_user,
        doctor_id=doctor_id,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
    )
    return DoctorAppointmentsResponse(
        doctor_id=doctor.id,
        doctor_code=doctor.doctor_code,
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get("/{appointment_id}", response_model=AppointmentDetailResponse)
def get_appointment_detail(
    appointment_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AppointmentDetailResponse:
    """Retrieve appointment details (Reception: any; Doctor: assigned only)."""
    return appointment_service.get_appointment_detail(
        db,
        current_user=current_user,
        appointment_id=appointment_id,
    )


@router.put("/{appointment_id}", response_model=AppointmentDetailResponse)
def update_appointment(
    payload: AppointmentUpdate,
    appointment_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    _current_user: User = Depends(require_reception),
) -> AppointmentDetailResponse:
    """Update an ONGOING appointment while preventing scheduling conflicts (Reception only)."""
    return appointment_service.update_appointment(
        db,
        appointment_id=appointment_id,
        payload=payload,
    )


@router.patch("/{appointment_id}/status", response_model=AppointmentDetailResponse)
def update_appointment_status(
    payload: AppointmentStatusUpdate,
    appointment_id: int = Path(..., gt=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> AppointmentDetailResponse:
    """Update appointment status (ONGOING or COMPLETED) by Reception or assigned Doctor."""
    return appointment_service.update_appointment_status(
        db,
        current_user=current_user,
        appointment_id=appointment_id,
        new_status=payload.status,
    )
