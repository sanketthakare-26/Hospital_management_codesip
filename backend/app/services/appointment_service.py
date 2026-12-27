"""Business logic and database operations for SmartCare Appointment Management."""

from __future__ import annotations

import math
from datetime import date, time

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models import Appointment, AppointmentStatus, Doctor, Patient, User, UserRole
from app.schemas.appointment import (
    AppointmentCreate,
    AppointmentDetailResponse,
    AppointmentDoctorSummary,
    AppointmentPatientSummary,
    AppointmentUpdate,
    TodayQueueItem,
)

MAX_CODE_RETRIES = 5


def _next_appointment_code(db: Session, year: int) -> str:
    """
    Generate the next sequential appointment code in the format `APT-YYYY-XXXX`.

    Uses `SELECT ... FOR UPDATE` inside the active transaction to serialize
    concurrent bookings targeting the latest sequence row.
    """
    prefix = f"APT-{year}-"
    stmt = (
        select(Appointment.appointment_code)
        .where(Appointment.appointment_code.like(f"{prefix}%"))
        .order_by(Appointment.id.desc())
        .limit(1)
        .with_for_update()
    )
    last_code = db.scalar(stmt)
    if last_code is None:
        return f"{prefix}0001"
    try:
        seq = int(last_code.split("-")[-1]) + 1
    except ValueError:
        seq = 1
    return f"{prefix}{seq:04d}"


def _to_detail(appt: Appointment) -> AppointmentDetailResponse:
    return AppointmentDetailResponse(
        id=appt.id,
        appointment_code=appt.appointment_code,
        patient_id=appt.patient_id,
        doctor_id=appt.doctor_id,
        appointment_date=appt.appointment_date,
        appointment_time=appt.appointment_time,
        reason=appt.reason,
        consultation_fee=appt.consultation_fee,
        status=appt.status,
        created_at=appt.created_at,
        updated_at=appt.updated_at,
        patient=AppointmentPatientSummary(
            id=appt.patient.id,
            patient_code=appt.patient.patient_code,
            full_name=appt.patient.full_name,
        ),
        doctor=AppointmentDoctorSummary(
            id=appt.doctor.id,
            doctor_code=appt.doctor.doctor_code,
            full_name=appt.doctor.full_name,
            department=appt.doctor.department,
            specialization=appt.doctor.specialization,
        ),
    )


def _lock_active_patient_and_doctor(
    db: Session,
    *,
    patient_id: int,
    doctor_id: int,
) -> tuple[Patient, Doctor]:
    """
    Fetch and row-lock Doctor and Patient records in a deterministic order
    to prevent concurrent double-booking conflicts.
    """
    doctor = db.scalar(select(Doctor).where(Doctor.id == doctor_id).with_for_update())
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor record not found.",
        )
    if not doctor.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book or update an appointment with an inactive doctor.",
        )

    patient = db.scalar(select(Patient).where(Patient.id == patient_id).with_for_update())
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient record not found.",
        )
    if not patient.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot book or update an appointment for an inactive patient.",
        )

    return patient, doctor


def _check_scheduling_conflicts(
    db: Session,
    *,
    patient_id: int,
    doctor_id: int,
    appointment_date: date,
    appointment_time: time,
    exclude_appointment_id: int | None = None,
) -> None:
    """Prevent duplicate doctor/date/time and patient/date/time bookings."""
    doc_stmt = select(Appointment.appointment_code).where(
        Appointment.doctor_id == doctor_id,
        Appointment.appointment_date == appointment_date,
        Appointment.appointment_time == appointment_time,
    )
    if exclude_appointment_id is not None:
        doc_stmt = doc_stmt.where(Appointment.id != exclude_appointment_id)
    doc_conflict = db.scalar(doc_stmt.limit(1))
    if doc_conflict is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Scheduling conflict: this doctor already has an appointment at "
                f"{appointment_date} {appointment_time.strftime('%H:%M')} ({doc_conflict})."
            ),
        )

    pat_stmt = select(Appointment.appointment_code).where(
        Appointment.patient_id == patient_id,
        Appointment.appointment_date == appointment_date,
        Appointment.appointment_time == appointment_time,
    )
    if exclude_appointment_id is not None:
        pat_stmt = pat_stmt.where(Appointment.id != exclude_appointment_id)
    pat_conflict = db.scalar(pat_stmt.limit(1))
    if pat_conflict is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Scheduling conflict: this patient already has an appointment at "
                f"{appointment_date} {appointment_time.strftime('%H:%M')} ({pat_conflict})."
            ),
        )


def get_appointment_or_404(db: Session, appointment_id: int) -> Appointment:
    appt = db.scalar(
        select(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .where(Appointment.id == appointment_id)
    )
    if appt is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Appointment record not found.",
        )
    return appt


def ensure_user_can_access_appointment(current_user: User, appt: Appointment) -> None:
    if current_user.role == UserRole.RECEPTION:
        return
    if current_user.doctor_id != appt.doctor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access or update this appointment.",
        )


def create_appointment(db: Session, payload: AppointmentCreate) -> Appointment:
    """Book a new appointment atomically with conflict validation and code generation."""
    year = date.today().year
    for attempt in range(MAX_CODE_RETRIES):
        try:
            _patient, doctor = _lock_active_patient_and_doctor(
                db,
                patient_id=payload.patient_id,
                doctor_id=payload.doctor_id,
            )
            _check_scheduling_conflicts(
                db,
                patient_id=payload.patient_id,
                doctor_id=payload.doctor_id,
                appointment_date=payload.appointment_date,
                appointment_time=payload.appointment_time,
            )

            fee = (
                payload.consultation_fee
                if payload.consultation_fee is not None
                else doctor.consultation_fee
            )
            code = _next_appointment_code(db, year)
            appt = Appointment(
                appointment_code=code,
                patient_id=payload.patient_id,
                doctor_id=payload.doctor_id,
                appointment_date=payload.appointment_date,
                appointment_time=payload.appointment_time,
                reason=payload.reason,
                consultation_fee=fee,
                status=AppointmentStatus.ONGOING,
            )
            db.add(appt)
            db.commit()
            return get_appointment_or_404(db, appt.id)
        except HTTPException:
            db.rollback()
            raise
        except IntegrityError:
            db.rollback()
            if attempt == MAX_CODE_RETRIES - 1:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Could not complete booking due to concurrent updates.",
                )

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Could not complete booking.",
    )


def list_appointments(
    db: Session,
    *,
    current_user: User,
    page: int,
    page_size: int,
    search: str | None = None,
    appointment_date: date | None = None,
    doctor_id: int | None = None,
    patient_id: int | None = None,
    status_filter: AppointmentStatus | None = None,
) -> tuple[list[AppointmentDetailResponse], int, int]:
    """Return role-scoped, filtered, paginated appointments."""
    stmt = select(Appointment).join(Patient, Appointment.patient_id == Patient.id)

    if current_user.role == UserRole.DOCTOR:
        if doctor_id is not None and doctor_id != current_user.doctor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors can only view their own assigned appointments.",
            )
        stmt = stmt.where(Appointment.doctor_id == current_user.doctor_id)
    elif doctor_id is not None:
        stmt = stmt.where(Appointment.doctor_id == doctor_id)

    if patient_id is not None:
        stmt = stmt.where(Appointment.patient_id == patient_id)

    if appointment_date is not None:
        stmt = stmt.where(Appointment.appointment_date == appointment_date)

    if status_filter is not None:
        stmt = stmt.where(Appointment.status == status_filter)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Appointment.appointment_code.ilike(pattern),
                Patient.full_name.ilike(pattern),
                Patient.patient_code.ilike(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    return [_to_detail(a) for a in rows], total, total_pages


def get_appointment_detail(
    db: Session,
    *,
    current_user: User,
    appointment_id: int,
) -> AppointmentDetailResponse:
    appt = get_appointment_or_404(db, appointment_id)
    ensure_user_can_access_appointment(current_user, appt)
    return _to_detail(appt)


def update_appointment(
    db: Session,
    *,
    appointment_id: int,
    payload: AppointmentUpdate,
) -> AppointmentDetailResponse:
    """Update editable fields of an ONGOING appointment while preventing conflicts."""
    fields = payload.model_fields_set
    if not fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    for required_field in (
        "patient_id",
        "doctor_id",
        "appointment_date",
        "appointment_time",
        "consultation_fee",
    ):
        if required_field in fields and getattr(payload, required_field) is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{required_field} cannot be null.",
            )

    try:
        appt = db.scalar(
            select(Appointment).where(Appointment.id == appointment_id).with_for_update()
        )
        if appt is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Appointment record not found.",
            )
        if appt.status == AppointmentStatus.COMPLETED:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Completed appointments cannot be modified to preserve history.",
            )

        new_patient_id = payload.patient_id if "patient_id" in fields else appt.patient_id
        new_doctor_id = payload.doctor_id if "doctor_id" in fields else appt.doctor_id
        new_date = payload.appointment_date if "appointment_date" in fields else appt.appointment_date
        new_time = payload.appointment_time if "appointment_time" in fields else appt.appointment_time

        if "appointment_date" in fields and new_date != appt.appointment_date and new_date < date.today():  # type: ignore[operator]
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="Appointment date cannot be moved to the past.",
            )

        _lock_active_patient_and_doctor(
            db,
            patient_id=new_patient_id,  # type: ignore[arg-type]
            doctor_id=new_doctor_id,  # type: ignore[arg-type]
        )
        _check_scheduling_conflicts(
            db,
            patient_id=new_patient_id,  # type: ignore[arg-type]
            doctor_id=new_doctor_id,  # type: ignore[arg-type]
            appointment_date=new_date,  # type: ignore[arg-type]
            appointment_time=new_time,  # type: ignore[arg-type]
            exclude_appointment_id=appt.id,
        )

        appt.patient_id = new_patient_id  # type: ignore[assignment]
        appt.doctor_id = new_doctor_id  # type: ignore[assignment]
        appt.appointment_date = new_date  # type: ignore[assignment]
        appt.appointment_time = new_time  # type: ignore[assignment]
        if "reason" in fields:
            appt.reason = payload.reason
        if "consultation_fee" in fields:
            appt.consultation_fee = payload.consultation_fee  # type: ignore[assignment]

        db.commit()
        return _to_detail(get_appointment_or_404(db, appt.id))
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Appointment update conflicted with an existing booking.",
        )


def update_appointment_status(
    db: Session,
    *,
    current_user: User,
    appointment_id: int,
    new_status: AppointmentStatus,
) -> AppointmentDetailResponse:
    """Update status between ONGOING and COMPLETED (Reception or assigned Doctor)."""
    appt = get_appointment_or_404(db, appointment_id)
    ensure_user_can_access_appointment(current_user, appt)

    appt.status = new_status
    db.commit()
    return _to_detail(get_appointment_or_404(db, appt.id))


def get_today_queue(
    db: Session,
    *,
    current_user: User,
    status_filter: AppointmentStatus | None = None,
) -> tuple[date, list[TodayQueueItem]]:
    """Return today's appointments sorted by time (uses server local date)."""
    today = date.today()
    stmt = (
        select(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .where(Appointment.appointment_date == today)
    )
    if current_user.role == UserRole.DOCTOR:
        stmt = stmt.where(Appointment.doctor_id == current_user.doctor_id)
    if status_filter is not None:
        stmt = stmt.where(Appointment.status == status_filter)

    rows = db.scalars(stmt.order_by(Appointment.appointment_time.asc(), Appointment.id.asc())).all()
    items = [
        TodayQueueItem(
            id=a.id,
            appointment_code=a.appointment_code,
            patient_id=a.patient_id,
            patient_name=a.patient.full_name,
            doctor_id=a.doctor_id,
            doctor_name=a.doctor.full_name,
            appointment_date=a.appointment_date,
            appointment_time=a.appointment_time,
            reason=a.reason,
            consultation_fee=a.consultation_fee,
            status=a.status,
        )
        for a in rows
    ]
    return today, items


def get_appointments_for_patient(
    db: Session,
    *,
    current_user: User,
    patient_id: int,
) -> tuple[Patient, list[AppointmentDetailResponse]]:
    """Return chronological appointment history for a patient (role-scoped for Doctors)."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient record not found.",
        )

    if current_user.role == UserRole.DOCTOR:
        assigned = db.scalar(
            select(Appointment.id)
            .where(
                Appointment.patient_id == patient.id,
                Appointment.doctor_id == current_user.doctor_id,
            )
            .limit(1)
        )
        if assigned is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You are not authorized to access this patient's appointment history.",
            )

    stmt = (
        select(Appointment)
        .options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .where(Appointment.patient_id == patient.id)
    )
    if current_user.role == UserRole.DOCTOR:
        stmt = stmt.where(Appointment.doctor_id == current_user.doctor_id)

    rows = db.scalars(
        stmt.order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
    ).all()
    return patient, [_to_detail(a) for a in rows]


def get_appointments_for_doctor(
    db: Session,
    *,
    current_user: User,
    doctor_id: int,
    page: int,
    page_size: int,
    status_filter: AppointmentStatus | None = None,
) -> tuple[Doctor, list[AppointmentDetailResponse], int, int]:
    """Return paginated appointments for a doctor (Doctor: own records only)."""
    doctor = db.get(Doctor, doctor_id)
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor record not found.",
        )

    if current_user.role == UserRole.DOCTOR and current_user.doctor_id != doctor.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this doctor's appointments.",
        )

    stmt = select(Appointment).where(Appointment.doctor_id == doctor.id)
    if status_filter is not None:
        stmt = stmt.where(Appointment.status == status_filter)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(joinedload(Appointment.patient), joinedload(Appointment.doctor))
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    return doctor, [_to_detail(a) for a in rows], total, total_pages
