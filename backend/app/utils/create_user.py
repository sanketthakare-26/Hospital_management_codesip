r"""Protected interactive CLI utility for creating SmartCare user accounts.

Usage (from backend/):
    .\.venv\Scripts\python.exe -m app.utils.create_user

Prompts for passwords securely via getpass so secrets never appear in shell
history, command-line arguments, or terminal output.
"""

from __future__ import annotations

import getpass
import sys

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import Doctor, User, UserRole

MIN_PASSWORD_LENGTH = 8


def create_user_record(
    db: Session,
    *,
    full_name: str,
    username: str,
    password: str,
    role: UserRole,
    email: str | None = None,
    doctor_id: int | None = None,
    is_active: bool = True,
) -> User:
    """Validate and persist a new Reception or Doctor user with an Argon2id hash."""
    clean_name = full_name.strip()
    clean_username = username.strip()
    clean_email = email.strip().lower() if email and email.strip() else None

    if not clean_name:
        raise ValueError("Full name is required.")
    if not clean_username:
        raise ValueError("Username is required.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValueError(f"Password must be at least {MIN_PASSWORD_LENGTH} characters long.")

    existing_username = db.scalar(select(User).where(User.username == clean_username))
    if existing_username is not None:
        raise ValueError(f"Username '{clean_username}' is already taken.")

    if clean_email is not None:
        existing_email = db.scalar(select(User).where(User.email == clean_email))
        if existing_email is not None:
            raise ValueError(f"Email '{clean_email}' is already registered.")

    resolved_doctor_id: int | None = None
    if role == UserRole.DOCTOR:
        if doctor_id is None:
            raise ValueError("A valid doctor_id is required for DOCTOR accounts.")
        doctor = db.get(Doctor, doctor_id)
        if doctor is None:
            raise ValueError(f"Doctor with id={doctor_id} does not exist.")
        linked_user = db.scalar(select(User).where(User.doctor_id == doctor_id))
        if linked_user is not None:
            raise ValueError(
                f"Doctor id={doctor_id} is already linked to user '{linked_user.username}'."
            )
        resolved_doctor_id = doctor.id
    elif doctor_id is not None:
        raise ValueError("RECEPTION accounts must not be linked to a doctor_id.")

    user = User(
        full_name=clean_name,
        username=clean_username,
        email=clean_email,
        hashed_password=hash_password(password),
        role=role,
        doctor_id=resolved_doctor_id,
        is_active=is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def _prompt_role() -> UserRole:
    raw = input("Role [RECEPTION / DOCTOR]: ").strip().upper()
    try:
        return UserRole(raw)
    except ValueError:
        raise ValueError("Role must be either RECEPTION or DOCTOR.")


def _prompt_doctor_id(db: Session) -> int:
    doctors = db.scalars(select(Doctor).order_by(Doctor.id)).all()
    if not doctors:
        raise ValueError(
            "No Doctor records found in the database. Create a Doctor record first "
            "before creating a DOCTOR user account."
        )
    print("\nAvailable Doctors:")
    for doc in doctors:
        print(f"  [{doc.id}] {doc.doctor_code} - {doc.full_name} ({doc.department})")
    raw_id = input("Enter doctor_id: ").strip()
    try:
        return int(raw_id)
    except ValueError:
        raise ValueError("doctor_id must be a valid integer.")


def main() -> int:
    print("SmartCare HMS — Create User Account")
    print("-----------------------------------")

    with SessionLocal() as db:
        try:
            full_name = input("Full Name: ").strip()
            username = input("Username: ").strip()
            email = input("Email (optional, press Enter to skip): ").strip() or None
            role = _prompt_role()

            doctor_id: int | None = None
            if role == UserRole.DOCTOR:
                doctor_id = _prompt_doctor_id(db)

            password = getpass.getpass(f"Password (min {MIN_PASSWORD_LENGTH} chars, hidden): ")
            confirm = getpass.getpass("Confirm Password (hidden): ")
            if password != confirm:
                raise ValueError("Passwords do not match.")

            user = create_user_record(
                db,
                full_name=full_name,
                username=username,
                password=password,
                role=role,
                email=email,
                doctor_id=doctor_id,
            )
        except ValueError as exc:
            print(f"\nError: {exc}", file=sys.stderr)
            return 1
        except KeyboardInterrupt:
            print("\nCancelled.", file=sys.stderr)
            return 1

    print("\nUser account created successfully:")
    print(f"  id:        {user.id}")
    print(f"  username:  {user.username}")
    print(f"  role:      {user.role.value}")
    print(f"  doctor_id: {user.doctor_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
