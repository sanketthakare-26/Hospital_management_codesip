"""Business logic and database operations for SmartCare Doctor Management."""

from __future__ import annotations

import math
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import case, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models import Appointment, AppointmentStatus, Doctor, User, UserRole
from app.schemas.doctor import (
    DoctorAppointmentSummaryItem,
    DoctorCreate,
    DoctorDashboardResponse,
    DoctorUpdate,
)

MAX_CODE_RETRIES = 5


def _next_doctor_code(db: Session, year: int) -> str:
    """
    Generate the next sequential doctor code in the format `DOC-YYYY-XXXX`.

    Uses `SELECT ... FOR UPDATE` inside the active transaction to serialize
    concurrent doctor registrations targeting the latest sequence row.
    """
    prefix = f"DOC-{year}-"
    stmt = (
        select(Doctor.doctor_code)
        .where(Doctor.doctor_code.like(f"{prefix}%"))
        .order_by(Doctor.id.desc())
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


def get_doctor_or_404(db: Session, doctor_id: int) -> Doctor:
    """Fetch a doctor by primary key or raise HTTP 404."""
    doctor = db.get(Doctor, doctor_id)
    if doctor is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Doctor record not found.",
        )
    return doctor


def ensure_user_can_access_doctor(current_user: User, doctor_id: int) -> None:
    """Allow Reception full access; restrict Doctor users to their own doctor_id."""
    if current_user.role == UserRole.RECEPTION:
        return
    if current_user.doctor_id != doctor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this doctor's records.",
        )


def _check_email_conflict(
    db: Session,
    email: str | None,
    *,
    exclude_doctor_id: int | None = None,
) -> None:
    if email is None:
        return
    stmt = select(Doctor.id).where(func.lower(Doctor.email) == email.lower())
    if exclude_doctor_id is not None:
        stmt = stmt.where(Doctor.id != exclude_doctor_id)
    if db.scalar(stmt.limit(1)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A doctor with this email address already exists.",
        )


def _check_duplicate_doctor(
    db: Session,
    *,
    full_name: str,
    mobile_number: str,
    specialization: str,
    exclude_doctor_id: int | None = None,
) -> None:
    stmt = select(Doctor.doctor_code).where(
        func.lower(Doctor.full_name) == full_name.lower(),
        Doctor.mobile_number == mobile_number,
        func.lower(Doctor.specialization) == specialization.lower(),
    )
    if exclude_doctor_id is not None:
        stmt = stmt.where(Doctor.id != exclude_doctor_id)
    existing_code = db.scalar(stmt.limit(1))
    if existing_code is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=(
                "A doctor with the same name, mobile number, and specialization "
                f"already exists (doctor_code: {existing_code})."
            ),
        )


def create_doctor(db: Session, payload: DoctorCreate) -> Doctor:
    """Register a new doctor with an auto-generated unique code (no login created)."""
    _check_email_conflict(db, payload.email)
    _check_duplicate_doctor(
        db,
        full_name=payload.full_name,
        mobile_number=payload.mobile_number,
        specialization=payload.specialization,
    )

    year = date.today().year
    for attempt in range(MAX_CODE_RETRIES):
        code = _next_doctor_code(db, year)
        doctor = Doctor(
            doctor_code=code,
            full_name=payload.full_name,
            specialization=payload.specialization,
            department=payload.department,
            mobile_number=payload.mobile_number,
            email=payload.email,
            consultation_fee=payload.consultation_fee,
            availability=payload.availability,
            is_active=True,
        )
        db.add(doctor)
        try:
            db.commit()
            db.refresh(doctor)
            return doctor
        except IntegrityError as exc:
            db.rollback()
            err_text = str(getattr(exc, "orig", exc)).lower()
            if "email" in err_text:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="A doctor with this email address already exists.",
                )
            if attempt == MAX_CODE_RETRIES - 1:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail="Could not generate a unique doctor code due to concurrent updates.",
                )

    raise HTTPException(
        status_code=status.HTTP_409_CONFLICT,
        detail="Could not generate a unique doctor code.",
    )


def list_doctors(
    db: Session,
    *,
    page: int,
    page_size: int,
    search: str | None = None,
    specialization: str | None = None,
    department: str | None = None,
    is_active: bool | None = None,
) -> tuple[list[Doctor], int, int]:
    """Return filtered, paginated doctor directory with total count and total_pages."""
    stmt = select(Doctor)

    if search and search.strip():
        pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Doctor.doctor_code.ilike(pattern),
                Doctor.full_name.ilike(pattern),
                Doctor.specialization.ilike(pattern),
                Doctor.department.ilike(pattern),
            )
        )

    if specialization and specialization.strip():
        stmt = stmt.where(func.lower(Doctor.specialization) == specialization.strip().lower())

    if department and department.strip():
        stmt = stmt.where(func.lower(Doctor.department) == department.strip().lower())

    if is_active is not None:
        stmt = stmt.where(Doctor.is_active.is_(is_active))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    items = db.scalars(
        stmt.order_by(Doctor.created_at.desc(), Doctor.id.desc())
        .offset(offset)
        .limit(page_size)
    ).all()
    return list(items), total, total_pages


def get_doctor_detail(
    db: Session,
    *,
    current_user: User,
    doctor_id: int,
) -> tuple[Doctor, int, bool]:
    """Return a single doctor profile, total appointments, and whether a login is linked."""
    doctor = get_doctor_or_404(db, doctor_id)
    ensure_user_can_access_doctor(current_user, doctor.id)

    total_appointments = (
        db.scalar(select(func.count(Appointment.id)).where(Appointment.doctor_id == doctor.id))
        or 0
    )
    has_login = (
        db.scalar(select(User.id).where(User.doctor_id == doctor.id).limit(1)) is not None
    )
    return doctor, total_appointments, has_login


def update_doctor(db: Session, *, doctor_id: int, payload: DoctorUpdate) -> Doctor:
    """Update editable fields of a doctor while preserving id and doctor_code."""
    doctor = get_doctor_or_404(db, doctor_id)
    fields = payload.model_fields_set
    if not fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    for required_field in (
        "full_name",
        "specialization",
        "department",
        "mobile_number",
        "consultation_fee",
        "availability",
    ):
        if required_field in fields and getattr(payload, required_field) is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{required_field} cannot be null.",
            )

    if "email" in fields:
        _check_email_conflict(db, payload.email, exclude_doctor_id=doctor.id)

    new_name = payload.full_name if "full_name" in fields else doctor.full_name
    new_mobile = payload.mobile_number if "mobile_number" in fields else doctor.mobile_number
    new_spec = payload.specialization if "specialization" in fields else doctor.specialization
    _check_duplicate_doctor(
        db,
        full_name=new_name,  # type: ignore[arg-type]
        mobile_number=new_mobile,  # type: ignore[arg-type]
        specialization=new_spec,  # type: ignore[arg-type]
        exclude_doctor_id=doctor.id,
    )

    for field in fields:
        setattr(doctor, field, getattr(payload, field))

    try:
        db.commit()
        db.refresh(doctor)
        return doctor
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Doctor update conflicted with an existing record.",
        )


def update_doctor_status(db: Session, *, doctor_id: int, is_active: bool) -> Doctor:
    """Activate or deactivate a doctor without deleting any historical or user records."""
    doctor = get_doctor_or_404(db, doctor_id)
    doctor.is_active = is_active
    db.commit()
    db.refresh(doctor)
    return doctor


def get_doctor_appointments(
    db: Session,
    *,
    current_user: User,
    doctor_id: int,
    page: int,
    page_size: int,
) -> tuple[Doctor, list[DoctorAppointmentSummaryItem], int, int]:
    """Return paginated appointment summary for a doctor (minimal patient info only)."""
    doctor = get_doctor_or_404(db, doctor_id)
    ensure_user_can_access_doctor(current_user, doctor.id)

    base_stmt = select(Appointment).where(Appointment.doctor_id == doctor.id)
    total = db.scalar(select(func.count()).select_from(base_stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    appointments = db.scalars(
        base_stmt.options(joinedload(Appointment.patient))
        .order_by(Appointment.appointment_date.desc(), Appointment.appointment_time.desc())
        .offset(offset)
        .limit(page_size)
    ).all()

    items = [
        DoctorAppointmentSummaryItem(
            id=appt.id,
            appointment_code=appt.appointment_code,
            patient_id=appt.patient_id,
            patient_name=appt.patient.full_name,
            appointment_date=appt.appointment_date,
            appointment_time=appt.appointment_time,
            reason=appt.reason,
            consultation_fee=appt.consultation_fee,
            status=appt.status,
        )
        for appt in appointments
    ]
    return doctor, items, total, total_pages


def get_doctor_dashboard(
    db: Session,
    *,
    current_user: User,
    doctor_id: int,
) -> DoctorDashboardResponse:
    """
    Return today's appointment counts and distinct assigned patient count.

    Uses the application server's local calendar date (`date.today()`).
    """
    doctor = get_doctor_or_404(db, doctor_id)
    ensure_user_can_access_doctor(current_user, doctor.id)

    today = date.today()
    row = db.execute(
        select(
            func.count(Appointment.id).label("total"),
            func.coalesce(
                func.sum(case((Appointment.status == AppointmentStatus.ONGOING, 1), else_=0)),
                0,
            ).label("ongoing"),
            func.coalesce(
                func.sum(case((Appointment.status == AppointmentStatus.COMPLETED, 1), else_=0)),
                0,
            ).label("completed"),
            func.count(func.distinct(Appointment.patient_id)).label("distinct_patients"),
        ).where(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date == today,
        )
    ).one()

    return DoctorDashboardResponse(
        doctor_id=doctor.id,
        doctor_code=doctor.doctor_code,
        date=today,
        timezone_assumption="server_local_date",
        today_total_appointments=int(row.total or 0),
        today_ongoing_appointments=int(row.ongoing or 0),
        today_completed_appointments=int(row.completed or 0),
        today_assigned_patients=int(row.distinct_patients or 0),
    )
