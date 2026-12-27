"""Authentication router exposing login and current-user endpoints.

Includes an in-memory sliding-window login rate limiter to throttle brute-force
attempts. For multi-worker production deployments, enforce equivalent limits in
a shared store (e.g., Redis) or reverse proxy / API gateway.
"""

from __future__ import annotations

import threading
import time
from collections import deque

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, hash_password, verify_password
from app.dependencies.auth import get_current_user
from app.models.user import User, UserRole
from app.schemas.auth import LoginRequest, TokenResponse, UserMeResponse, UserSummary

router = APIRouter(prefix="/api/auth", tags=["Authentication"])

# Pre-computed dummy Argon2id hash used when username does not exist to reduce timing leaks.
_DUMMY_HASH = hash_password("smartcare-dummy-timing-guard")

# In-memory sliding-window login throttling
_RATE_WINDOW_SECONDS = 300
_MAX_FAILURES_PER_USER_IP = 10
_MAX_FAILURES_PER_IP = 25
_rate_lock = threading.Lock()
_failed_by_user_ip: dict[tuple[str, str], deque[float]] = {}
_failed_by_ip: dict[str, deque[float]] = {}


def _prune(bucket: deque[float], now: float) -> None:
    cutoff = now - _RATE_WINDOW_SECONDS
    while bucket and bucket[0] < cutoff:
        bucket.popleft()


def _check_rate_limit(client_ip: str, username: str) -> None:
    now = time.monotonic()
    with _rate_lock:
        ip_bucket = _failed_by_ip.get(client_ip)
        if ip_bucket:
            _prune(ip_bucket, now)
            if len(ip_bucket) >= _MAX_FAILURES_PER_IP:
                retry_after = max(1, int(_RATE_WINDOW_SECONDS - (now - ip_bucket[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many failed login attempts. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )
        user_bucket = _failed_by_user_ip.get((client_ip, username.lower()))
        if user_bucket:
            _prune(user_bucket, now)
            if len(user_bucket) >= _MAX_FAILURES_PER_USER_IP:
                retry_after = max(1, int(_RATE_WINDOW_SECONDS - (now - user_bucket[0])))
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Too many failed login attempts. Please try again later.",
                    headers={"Retry-After": str(retry_after)},
                )


def _record_failure(client_ip: str, username: str) -> None:
    now = time.monotonic()
    with _rate_lock:
        ip_bucket = _failed_by_ip.setdefault(client_ip, deque())
        _prune(ip_bucket, now)
        ip_bucket.append(now)

        key = (client_ip, username.lower())
        user_bucket = _failed_by_user_ip.setdefault(key, deque())
        _prune(user_bucket, now)
        user_bucket.append(now)


def _clear_failures(client_ip: str, username: str) -> None:
    with _rate_lock:
        _failed_by_user_ip.pop((client_ip, username.lower()), None)


@router.post("/login", response_model=TokenResponse)
def login(
    payload: LoginRequest,
    request: Request,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate a Reception or Doctor user and return a Bearer JWT."""
    client_ip = request.client.host if request.client else "unknown"
    username = payload.username.strip()

    _check_rate_limit(client_ip, username)

    user = db.scalar(select(User).where(User.username == username))
    if user is None:
        verify_password(payload.password, _DUMMY_HASH)
        _record_failure(client_ip, username)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not verify_password(payload.password, user.hashed_password):
        _record_failure(client_ip, username)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account is inactive.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user.role == UserRole.DOCTOR and user.doctor_id is None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Doctor account is not linked to a valid doctor profile.",
        )

    _clear_failures(client_ip, username)
    access_token = create_access_token(user_id=user.id, role=user.role.value)
    return TokenResponse(
        access_token=access_token,
        token_type="bearer",
        user=UserSummary.model_validate(user),
    )


@router.get("/me", response_model=UserMeResponse)
def read_current_user(current_user: User = Depends(get_current_user)) -> UserMeResponse:
    """Return profile information for the currently authenticated user."""
    return UserMeResponse.model_validate(current_user)
