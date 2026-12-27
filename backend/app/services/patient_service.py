"""Business logic and database operations for SmartCare Patient Management."""

from __future__ import annotations

import math
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models import Appointment, Patient, User, UserRole
from app.schemas.patient import (
    PatientAppointmentHistoryItem,
    PatientCreate,
    PatientUpdate,
    calculate_age_from_dob,
)

MAX_CODE_RETRIES = 5


def _next_patient_code(db: Session, year: int) -> str:
    """
    Generate the next sequential patient code in the format `PAT-YYYY-XXXX`.

    Uses `SELECT ... FOR UPDATE` inside the active transaction to serialize
    concurrent registrations targeting the latest sequence row.
    """
    prefix = f"PAT-{year}-"
    stmt = (
        select(Patient.patient_code)
        .where(Patient.patient_code.like(f"{prefix}%"))
        .order_by(Patient.id.desc())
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


def _find_genuine_duplicate(
    db: Session,
    *,
    full_name: str,
    mobile_number: str,
    date_of_birth: date | None,
    exclude_patient_id: int | None = None,
) -> Patient | None:
    """
    Detect genuine duplicate patient records (same normalized name, mobile number,
    and date of birth) without blocking different family members who share a phone.
    """
    stmt = select(Patient).where(
        func.lower(Patient.full_name) == full_name.strip().lower(),
        Patient.mobile_number == mobile_number,
    )
    if date_of_birth is not None:
        stmt = stmt.where(Patient.date_of_birth == date_of_birth)
    else:
        stmt = stmt.where(Patient.date_of_birth.is_(None))
    if exclude_patient_id is not None:
        stmt = stmt.where(Patient.id != exclude_patient_id)
    return db.scalar(stmt.limit(1))


def get_patient_or_404(db: Session, patient_id: int) -> Patient:
    """Fetch a patient by primary key or raise HTTP 404."""
    patient = db.get(Patient, patient_id)
    if patient is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Patient record not found.",
        )
    return patient


def ensure_user_can_access_patient(db: Session, current_user: User, patient_id: int) -> None:
    """Allow Reception full access; restrict Doctors to patients in their appointments."""
    if current_user.role == UserRole.RECEPTION:
        return
    if current_user.doctor_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor account is not linked to a valid doctor profile.",
        )
    assigned_id = db.scalar(
        select(Appointment.id)
        .where(
            Appointment.patient_id == patient_id,
            Appointment.doctor_id == current_user.doctor_id,
        )
        .limit(1)
    )
    if assigned_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this patient record.",
        )


def create_patient(db: Session, payload: PatientCreate) -> tuple[Patient, str | None]:
    """
    Register a new patient with an auto-generated unique code.

    Returns `(patient, warning_message)` where `warning_message` is populated
    when another existing patient shares the same mobile number.
    """
    duplicate = _find_genuine_duplicate(
        db,
        full_name=payload.full_name,
        mobile_number=payload.mobile_number,
        date_of_birth=payload.date_of_birth,
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "A patient with the same name, mobile number, and date of birth "
                f"already exists (patient_code: {duplicate.patient_code})."
            ),
        )

    shared_mobile = db.scalar(
        select(Patient.id).where(Patient.mobile_number == payload.mobile_number).limit(1)
    )
    warning = (
        "Another patient record shares this mobile number."
        if shared_mobile is not None
        else None
    )

    year = date.today().year
    for attempt in range(MAX_CODE_RETRIES):
        code = _next_patient_code(db, year)
        patient = Patient(
            patient_code=code,
            full_name=payload.full_name,
            date_of_birth=payload.date_of_birth,
            age=payload.age,
            gender=payload.gender,
            mobile_number=payload.mobile_number,
            address=payload.address,
            emergency_contact=payload.emergency_contact,
            is_active=True,
        )
        db.add(patient)
        try:
            db.commit()
            db.refresh(patient)
            return patient, warning
        except IntegrityError:
            db.rollback()
            if attempt == MAX_CODE_RETRIES - 1:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Could not generate a unique patient code due to concurrent updates.",
                )

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Could not generate a unique patient code.",
    )


def list_patients(
    db: Session,
    *,
    current_user: User,
    page: int,
    page_size: int,
    search: str | None = None,
    gender: str | None = None,
    is_active: bool | None = None,
) -> tuple[list[Patient], int, int]:
    """Return role-scoped, filtered, paginated patient list with total and total_pages."""
    stmt = select(Patient)

    if current_user.role == UserRole.DOCTOR:
        if current_user.doctor_id is None:
            return [], 0, 0
        assigned_patients = (
            select(Appointment.patient_id)
            .where(Appointment.doctor_id == current_user.doctor_id)
            .distinct()
        )
        stmt = stmt.where(Patient.id.in_(assigned_patients))

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Patient.patient_code.ilike(pattern),
                Patient.full_name.ilike(pattern),
                Patient.mobile_number.ilike(pattern),
            )
        )

    if gender and gender.strip():
        stmt = stmt.where(func.lower(Patient.gender) == gender.strip().lower())

    if is_active is not None:
        stmt = stmt.where(Patient.is_active.is_(is_active))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    items = db.scalars(
        stmt.order_by(Patient.created_at.desc(), Patient.id.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    return list(items), total, total_pages


def get_patient_detail(
    db: Session,
    *,
    current_user: User,
    patient_id: int,
) -> tuple[Patient, int]:
    """Return a single patient and their role-scoped appointment count."""
    patient = get_patient_or_404(db, patient_id)
    ensure_user_can_access_patient(db, current_user, patient.id)

    count_stmt = select(func.count(Appointment.id)).where(Appointment.patient_id == patient.id)
    if current_user.role == UserRole.DOCTOR:
        count_stmt = count_stmt.where(Appointment.doctor_id == current_user.doctor_id)
    total_appointments = db.scalar(count_stmt) or 0
    return patient, total_appointments


def update_patient(db: Session, *, patient_id: int, payload: PatientUpdate) -> Patient:
    """Update editable fields of an existing patient while preserving id and patient_code."""
    patient = get_patient_or_404(db, patient_id)
    fields = payload.model_fields_set
    if not fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    if "full_name" in fields and payload.full_name is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="full_name cannot be null.",
        )
    if "mobile_number" in fields and payload.mobile_number is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="mobile_number cannot be null.",
        )

    new_name = payload.full_name if "full_name" in fields else patient.full_name
    new_mobile = payload.mobile_number if "mobile_number" in fields else patient.mobile_number
    new_dob = payload.date_of_birth if "date_of_birth" in fields else patient.date_of_birth

    duplicate = _find_genuine_duplicate(
        db,
        full_name=new_name,
        mobile_number=new_mobile,
        date_of_birth=new_dob,
        exclude_patient_id=patient.id,
    )
    if duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "Another patient with the same name, mobile number, and date of birth "
                f"already exists (patient_code: {duplicate.patient_code})."
            ),
        )

    if "full_name" in fields:
        patient.full_name = payload.full_name  # type: ignore[assignment]
    if "mobile_number" in fields:
        patient.mobile_number = payload.mobile_number  # type: ignore[assignment]
    if "gender" in fields:
        patient.gender = payload.gender
    if "address" in fields:
        patient.address = payload.address
    if "emergency_contact" in fields:
        patient.emergency_contact = payload.emergency_contact
    if "date_of_birth" in fields:
        patient.date_of_birth = payload.date_of_birth
        if payload.date_of_birth is not None:
            patient.age = calculate_age_from_dob(payload.date_of_birth)
        elif "age" in fields:
            patient.age = payload.age
    elif "age" in fields:
        if patient.date_of_birth is not None:
            patient.age = calculate_age_from_dob(patient.date_of_birth)
        else:
            patient.age = payload.age

    try:
        db.commit()
        db.refresh(patient)
        return patient
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Patient update conflicted with an existing record.",
        )


def update_patient_status(db: Session, *, patient_id: int, is_active: bool) -> Patient:
    """Activate or deactivate a patient without deleting any historical records."""
    patient = get_patient_or_404(db, patient_id)
    patient.is_active = is_active
    db.commit()
    db.refresh(patient)
    return patient


def get_patient_appointment_history(
    db: Session,
    *,
    current_user: User,
    patient_id: int,
) -> tuple[Patient, list[PatientAppointmentHistoryItem]]:
    """Return role-scoped appointment history for a patient."""
    patient = get_patient_or_404(db, patient_id)
    ensure_user_can_access_patient(db, current_user, patient.id)

    stmt = (
        select(Appointment)
        .options(joinedload(Appointment.doctor))
        .where(Appointment.patient_id == patient.id)
    )
    if current_user.role == UserRole.DOCTOR:
        stmt = stmt.where(Appointment.doctor_id == current_user.doctor_id)

    appointments = db.scalars(
        stmt.order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
    ).all()

    items = [
        PatientAppointmentHistoryItem(
            id=appt.id,
            appointment_code=appt.appointment_code,
            appointment_date=appt.appointment_date,
            appointment_time=appt.appointment_time,
            doctor_id=appt.doctor_id,
            doctor_code=appt.doctor.doctor_code,
            doctor_name=appt.doctor.full_name,
            doctor_department=appt.doctor.department,
            reason=appt.reason,
            consultation_fee=appt.consultation_fee,
            status=appt.status,
        )
        for appt in appointments
    ]
    return patient, items
