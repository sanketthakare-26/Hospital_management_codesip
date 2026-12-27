"""Pydantic schemas for SmartCare authentication endpoints."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field

from app.models.user import UserRole


class LoginRequest(BaseModel):
    """Credentials payload for POST /api/auth/login."""

    username: str = Field(..., min_length=1, max_length=80)
    password: str = Field(..., min_length=1)


class UserSummary(BaseModel):
    """Safe public user summary returned after login (never includes hashed_password)."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    username: str
    role: UserRole
    doctor_id: int | None = None


class TokenResponse(BaseModel):
    """Bearer access token response returned by POST /api/auth/login."""

    access_token: str
    token_type: str = "bearer"
    user: UserSummary


class UserMeResponse(BaseModel):
    """Current authenticated user profile returned by GET /api/auth/me."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    username: str
    email: str | None = None
    role: UserRole
    doctor_id: int | None = None
    is_active: bool
