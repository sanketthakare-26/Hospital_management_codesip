"""Business logic and transactional database operations for SmartCare Prescriptions."""

from __future__ import annotations

import math
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import (
    AppointmentStatus,
    Consultation,
    Prescription,
    PrescriptionMedicine,
    User,
    UserRole,
)
from app.schemas.prescription import (
    PrescriptionCreate,
    PrescriptionDetailResponse,
    PrescriptionDoctorSummary,
    PrescriptionListItem,
    PrescriptionMedicineResponse,
    PrescriptionPatientSummary,
    PrescriptionUpdate,
)


def _to_detail(rx: Prescription) -> PrescriptionDetailResponse:
    ordered_meds = sorted(rx.medicines, key=lambda m: m.id)
    return PrescriptionDetailResponse(
        id=rx.id,
        consultation_id=rx.consultation_id,
        patient_id=rx.patient_id,
        doctor_id=rx.doctor_id,
        prescription_date=rx.prescription_date,
        notes=rx.notes,
        created_at=rx.created_at,
        patient=PrescriptionPatientSummary(
            id=rx.patient.id,
            patient_code=rx.patient.patient_code,
            full_name=rx.patient.full_name,
        ),
        doctor=PrescriptionDoctorSummary(
            id=rx.doctor.id,
            doctor_code=rx.doctor.doctor_code,
            full_name=rx.doctor.full_name,
            department=rx.doctor.department,
            specialization=rx.doctor.specialization,
        ),
        medicines=[PrescriptionMedicineResponse.model_validate(m) for m in ordered_meds],
    )


def _to_list_item(rx: Prescription) -> PrescriptionListItem:
    return PrescriptionListItem(
        id=rx.id,
        consultation_id=rx.consultation_id,
        patient_id=rx.patient_id,
        doctor_id=rx.doctor_id,
        prescription_date=rx.prescription_date,
        notes=rx.notes,
        created_at=rx.created_at,
        medicine_count=len(rx.medicines),
        patient=PrescriptionPatientSummary(
            id=rx.patient.id,
            patient_code=rx.patient.patient_code,
            full_name=rx.patient.full_name,
        ),
        doctor=PrescriptionDoctorSummary(
            id=rx.doctor.id,
            doctor_code=rx.doctor.doctor_code,
            full_name=rx.doctor.full_name,
            department=rx.doctor.department,
            specialization=rx.doctor.specialization,
        ),
    )


def get_prescription_or_404(db: Session, prescription_id: int) -> Prescription:
    rx = db.scalar(
        select(Prescription)
        .options(
            joinedload(Prescription.patient),
            joinedload(Prescription.doctor),
            joinedload(Prescription.medicines),
            joinedload(Prescription.consultation).joinedload(Consultation.appointment),
        )
        .where(Prescription.id == prescription_id)
    )
    if rx is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Prescription record not found.",
        )
    return rx


def ensure_user_can_view_prescription(current_user: User, rx: Prescription) -> None:
    if current_user.role == UserRole.RECEPTION:
        return
    if current_user.doctor_id != rx.doctor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to access this prescription.",
        )


def ensure_doctor_owns_prescription(current_user: User, rx: Prescription) -> None:
    if current_user.role != UserRole.DOCTOR or current_user.doctor_id != rx.doctor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the assigned doctor can modify this prescription.",
        )


def create_prescription(
    db: Session,
    *,
    current_user: User,
    consultation_id: int,
    payload: PrescriptionCreate,
) -> PrescriptionDetailResponse:
    """Create a prescription and all its medicines atomically in one DB transaction."""
    consultation = db.get(Consultation, consultation_id)
    if consultation is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Consultation record not found.",
        )
    if current_user.doctor_id != consultation.doctor_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only create prescriptions for your own consultations.",
        )

    try:
        rx = Prescription(
            consultation_id=consultation.id,
            patient_id=consultation.patient_id,
            doctor_id=consultation.doctor_id,
            prescription_date=payload.prescription_date or date.today(),
            notes=payload.notes,
        )
        db.add(rx)
        db.flush()  # Populate rx.id inside the transaction

        for med in payload.medicines:
            db.add(
                PrescriptionMedicine(
                    prescription_id=rx.id,
                    medicine_name=med.medicine_name,
                    strength=med.strength,
                    dosage=med.dosage,
                    frequency=med.frequency,
                    duration=med.duration,
                    quantity=med.quantity,
                    instructions=med.instructions,
                )
            )

        db.commit()
        return _to_detail(get_prescription_or_404(db, rx.id))
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise


def list_prescriptions(
    db: Session,
    *,
    current_user: User,
    page: int,
    page_size: int,
    patient_id: int | None = None,
    doctor_id: int | None = None,
    consultation_id: int | None = None,
    prescription_date: date | None = None,
) -> tuple[list[PrescriptionListItem], int, int]:
    """Return role-scoped, filtered, paginated prescriptions with medicine counts."""
    stmt = select(Prescription)
    if current_user.role == UserRole.DOCTOR:
        if doctor_id is not None and doctor_id != current_user.doctor_id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Doctors can only view their own prescriptions.",
            )
        stmt = stmt.where(Prescription.doctor_id == current_user.doctor_id)
    elif doctor_id is not None:
        stmt = stmt.where(Prescription.doctor_id == doctor_id)

    if patient_id is not None:
        stmt = stmt.where(Prescription.patient_id == patient_id)
    if consultation_id is not None:
        stmt = stmt.where(Prescription.consultation_id == consultation_id)
    if prescription_date is not None:
        stmt = stmt.where(Prescription.prescription_date == prescription_date)

    total = db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
    total_pages = math.ceil(total / page_size) if total > 0 else 0

    offset = (page - 1) * page_size
    rows = db.scalars(
        stmt.options(
            joinedload(Prescription.patient),
            joinedload(Prescription.doctor),
            joinedload(Prescription.medicines),
        )
        .order_by(Prescription.prescription_date.desc(), Prescription.id.desc())
        .offset(offset)
        .limit(page_size)
    ).unique().all()
    return [_to_list_item(rx) for rx in rows], total, total_pages


def get_prescription_detail(
    db: Session,
    *,
    current_user: User,
    prescription_id: int,
) -> PrescriptionDetailResponse:
    rx = get_prescription_or_404(db, prescription_id)
    ensure_user_can_view_prescription(current_user, rx)
    return _to_detail(rx)


def update_prescription(
    db: Session,
    *,
    current_user: User,
    prescription_id: int,
    payload: PrescriptionUpdate,
) -> PrescriptionDetailResponse:
    """
    Update prescription metadata and upsert medicine entries atomically.

    Medicine upsert policy:
    - Entries with `id` update that existing medicine row belonging to this prescription.
    - Entries without `id` are inserted as new medicine rows.
    - Existing medicine rows omitted from the payload are preserved intact.
    """
    fields = payload.model_fields_set
    if not fields:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields provided for update.",
        )

    rx = get_prescription_or_404(db, prescription_id)
    ensure_doctor_owns_prescription(current_user, rx)

    if rx.consultation.appointment.status == AppointmentStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Prescriptions for completed consultations cannot be modified.",
        )

    existing_by_id = {m.id: m for m in rx.medicines}

    try:
        if "prescription_date" in fields:
            if payload.prescription_date is None:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="prescription_date cannot be null.",
                )
            rx.prescription_date = payload.prescription_date

        if "notes" in fields:
            rx.notes = payload.notes

        if "medicines" in fields and payload.medicines is not None:
            for entry in payload.medicines:
                entry_fields = entry.model_fields_set - {"id"}
                if entry.id is not None:
                    med = existing_by_id.get(entry.id)
                    if med is None:
                        raise HTTPException(
                            status_code=status.HTTP_404_NOT_FOUND,
                            detail=f"Medicine id={entry.id} not found on this prescription.",
                        )
                    for fname in ("medicine_name", "dosage"):
                        if fname in entry_fields and getattr(entry, fname) is None:
                            raise HTTPException(
                                status_code=status.HTTP_400_BAD_REQUEST,
                                detail=f"{fname} cannot be null.",
                            )
                    for fname in entry_fields:
                        setattr(med, fname, getattr(entry, fname))
                else:
                    if not entry.medicine_name or not entry.dosage:
                        raise HTTPException(
                            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                            detail="New medicine entries require medicine_name and dosage.",
                        )
                    db.add(
                        PrescriptionMedicine(
                            prescription_id=rx.id,
                            medicine_name=entry.medicine_name,
                            strength=entry.strength,
                            dosage=entry.dosage,
                            frequency=entry.frequency,
                            duration=entry.duration,
                            quantity=entry.quantity,
                            instructions=entry.instructions,
                        )
                    )

        db.commit()
        return _to_detail(get_prescription_or_404(db, rx.id))
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise
