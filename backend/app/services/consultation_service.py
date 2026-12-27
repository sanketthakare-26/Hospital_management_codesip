"""Business logic and database operations for SmartCare Consultations."""

from __future__ import annotations

import math
from datetime import date, datetime, time

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.models import Appointment, AppointmentStatus, Consultation, Patient, Prescription, User, UserRole
from app.schemas.consultation import (
    ConsultationAppointmentSummary,
    ConsultationCreate,
    ConsultationDetailResponse,
    ConsultationDoctorSummary,
    ConsultationPatientSummary,
    ConsultationPrescriptionSummary,
    ConsultationUpdate,
)


def _to_detail(c: Consultation) -> ConsultationDetailResponse:
    rx_summaries = [
        ConsultationPrescriptionSummary(
            id=rx.id,
            prescription_date=rx.prescription_date,
            notes=rx.notes,
            medicine_count=len(rx.medicines),
            created_at=rx.created_at,
        )
        for rx in sorted(c.prescriptions, key=lambda r: (r.id))
    ]
    return ConsultationDetailResponse(
        id=c.id,
        appointment_id=c.appointment_id,
        patient_id=c.patient_id,
        doctor_id=c.doctor_id,
        chief_complaint=c.chief_complaint,
        diagnosis=c.diagnosis,
        clinical_notes=c.clinical_notes,
        advice=c.advice,
        blood_pressure=c.blood_pressure,
        temperature=c.temperature,
        pulse=c.pulse,
        weight=c.weight,
        created_at=c.created_at,
        updated_at=c.updated_at,
        patient=ConsultationPatientSummary(
            id=c.patient.id,
            patient_code=c.patient.patient_code,
            full_name=c.patient.full_name,
        ),
        doctor=ConsultationDoctorSummary(
            id=c.doctor.id,
            doctor_code=c.doctor.doctor_code,
            full_name=c.doctor.full_name,
            department=c.doctor.department,
            specialization=c.doctor.specialization,
        ),
        appointment=ConsultationAppointmentSummary(
            id=c.appointment.id,
            appointment_code=c.appointment.appointment_code,
            appointment_date=c.appointment.appointment_date,
            appointment_time=c.appointment.appointment_time,
            status=c.appointment.status,
        ),
        prescriptions=rx_summaries,
    )


def get_consultation_or_404(db: Session, consultation_id: int) -> Consultation:
    consultation = db.scalar(
        select(Consultation)
        .options(
            joinedload(Consultation.patient),
            joinedload(Consultation.doctor),
            joinedload(Consultation.appointment),
            joinedload(Consultation.prescriptions).joinedload(Prescription.medicines),
        )
        .where(Consultation.id == consultation_id)
    )
    if consultation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consultation record not found.",
        )
    return consultation


def ensure_user_can_view_consultation(current_user: User, consultation: Consultation) -> None:
    if current_user.role == UserRole.RECEPTION:
        return
    if current_user.doctor_id != consultation.doctor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this consultation record.",
        )


def ensure_doctor_owns_consultation(current_user: User, consultation: Consultation) -> None:
    if current_user.role != UserRole.DOCTOR or current_user.doctor_id != consultation.doctor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the assigned doctor can modify this consultation record.",
        )


def create_consultation(
    db: Session,
    *,
    current_user: User,
    payload: ConsultationCreate,
) -> ConsultationDetailResponse:
    """Create a consultation for an appointment assigned to the authenticated doctor."""
    try:
        appt = db.scalar(
            select(Appointment)
            .where(Appointment.id == payload.appointment_id)
            .with_for_update()
        )
        if appt is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Appointment record not found.",
            )
        if current_user.doctor_id != appt.doctor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only create consultations for your own assigned appointments.",
            )

        existing = db.scalar(
            select(Consultation.id).where(Consultation.appointment_id == appt.id).limit(1)
        )
        if existing is not None:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="A consultation already exists for this appointment.",
            )

        consultation = Consultation(
            appointment_id=appt.id,
            patient_id=appt.patient_id,
            doctor_id=appt.doctor_id,
            chief_complaint=payload.chief_complaint,
            diagnosis=payload.diagnosis,
            clinical_notes=payload.clinical_notes,
            advice=payload.advice,
            blood_pressure=payload.blood_pressure,
            temperature=payload.temperature,
            pulse=payload.pulse,
            weight=payload.weight,
        )
        db.add(consultation)
        db.commit()
        return _to_detail(get_consultation_or_404(db, consultation.id))
    except HTTPException:
        db.rollback()
        raise
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A consultation already exists for this appointment.",
        )


def list_consultations(
    db: Session,
    *,
    current_user: User,
    page: int,
    page_size: int,
    patient_id: int | None = None,
    doctor_id: int | None = None,
    appointment_id: int | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> tuple[list[ConsultationDetailResponse], int, int]:
    """Return role-scoped, filtered, paginated consultations."""
    if date_from is not None and date_to is not None and date_from > date_to:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="date_from cannot be after date_to.",
        )

    stmt = select(Consultation)
    if current_user.role == UserRole.DOCTOR:
        if doctor_id is not None and doctor_id != current_user.doctor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors can only view their own consultations.",
            )
        stmt = stmt.where(Consultation.doctor_id == current_user.doctor_id)
    elif doctor_id is not None:
        stmt = stmt.where(Consultation.doctor_id == doctor_id)

    if patient_id is not None:
        stmt = stmt.where(Consultation.patient_id == patient_id)
    if appointment_id is not None:
        stmt = stmt.where(Consultation.appointment_id == appointment_id)
    if date_from is not None:
        stmt = stmt.where(Consultation.created_at >= datetime.combine(date_from, time.min))
    if date_to is not None:
        stmt = stmt.where(Consultation.created_at <= datetime.combine(date_to, time.max))

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(
            joinedload(Consultation.patient),
            joinedload(Consultation.doctor),
            joinedload(Consultation.appointment),
            joinedload(Consultation.prescriptions).joinedload(Prescription.medicines),
        )
        .order_by(Consultation.created_at.desc(), Consultation.id.desc())
        .offset(offset)
        .limit(page_size)
    ).unique().all()
    return [_to_detail(c) for c in rows], total, total_pages


def get_consultation_detail(
    db: Session,
    *,
    current_user: User,
    consultation_id: int,
) -> ConsultationDetailResponse:
    consultation = get_consultation_or_404(db, consultation_id)
    ensure_user_can_view_consultation(current_user, consultation)
    return _to_detail(consultation)


def update_consultation(
    db: Session,
    *,
    current_user: User,
    consultation_id: int,
    payload: ConsultationUpdate,
) -> ConsultationDetailResponse:
    """Update clinical fields and vitals (assigned Doctor only)."""
    fields = payload.model_fields_set
    if not fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )
    if "chief_complaint" in fields and payload.chief_complaint is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="chief_complaint cannot be null.",
        )

    consultation = get_consultation_or_404(db, consultation_id)
    ensure_doctor_owns_consultation(current_user, consultation)

    if consultation.appointment.status == AppointmentStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Completed consultations cannot be modified to preserve clinical history.",
        )

    for field in fields:
        setattr(consultation, field, getattr(payload, field))

    db.commit()
    return _to_detail(get_consultation_or_404(db, consultation.id))


def get_patient_consultations(
    db: Session,
    *,
    current_user: User,
    patient_id: int,
    page: int,
    page_size: int,
) -> tuple[Patient, list[ConsultationDetailResponse], int, int]:
    """Return paginated consultation history for a patient (role-scoped for Doctors)."""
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
                detail="You are not authorized to access this patient's consultation history.",
            )

    stmt = select(Consultation).where(Consultation.patient_id == patient.id)
    if current_user.role == UserRole.DOCTOR:
        stmt = stmt.where(Consultation.doctor_id == current_user.doctor_id)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(
            joinedload(Consultation.patient),
            joinedload(Consultation.doctor),
            joinedload(Consultation.appointment),
            joinedload(Consultation.prescriptions).joinedload(Prescription.medicines),
        )
        .order_by(Consultation.created_at.desc(), Consultation.id.desc())
        .offset(offset)
        .limit(page_size)
    ).unique().all()
    return patient, [_to_detail(c) for c in rows], total, total_pages
