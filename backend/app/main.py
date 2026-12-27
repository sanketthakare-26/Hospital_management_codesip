import logging

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.core.database import check_database_connection
from app.routers.appointments import router as appointments_router
from app.routers.auth import router as auth_router
from app.routers.consultations import router as consultations_router
from app.routers.doctors import router as doctors_router
from app.routers.invoices import router as invoices_router
from app.routers.patients import router as patients_router
from app.routers.payments import router as payments_router
from app.routers.prescriptions import router as prescriptions_router

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("smartcare.api")

app = FastAPI(
    title=f"{settings.APP_NAME} API",
    version=settings.APP_VERSION,
    description=(
        "Backend API foundation for SmartCare Hospital Management System. "
        "Supports Reception and Doctor modules with MySQL and SQLAlchemy."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
)

# Configure CORS for the React + Vite frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["X-Warning"],
)


# ---------------------------------------------------------------------------
# Security Headers Middleware
# ---------------------------------------------------------------------------
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    if request.url.path.startswith("/api/"):
        response.headers["Cache-Control"] = "no-store"
    return response


# ---------------------------------------------------------------------------
# Centralized Error Handling
# ---------------------------------------------------------------------------
@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "error": True,
            "status_code": exc.status_code,
            "detail": exc.detail,
            "path": str(request.url.path),
        },
        headers=exc.headers,
    )


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
        content={
            "error": True,
            "status_code": status.HTTP_422_UNPROCESSABLE_ENTITY,
            "detail": "Request validation failed",
            "errors": jsonable_encoder(exc.errors()),
            "path": str(request.url.path),
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    # Log exception class and path only — avoid logging bound SQL params or PII.
    logger.error("Unhandled error (%s) on %s", exc.__class__.__name__, request.url.path)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "error": True,
            "status_code": status.HTTP_500_INTERNAL_SERVER_ERROR,
            "detail": "An internal server error occurred.",
            "path": str(request.url.path),
        },
    )


# ---------------------------------------------------------------------------
# API Routers
# ---------------------------------------------------------------------------
app.include_router(auth_router)
app.include_router(patients_router)
app.include_router(doctors_router)
app.include_router(appointments_router)
app.include_router(consultations_router)
app.include_router(prescriptions_router)
app.include_router(invoices_router)
app.include_router(payments_router)


# ---------------------------------------------------------------------------
# Foundation Endpoints
# ---------------------------------------------------------------------------
@app.get("/", tags=["Root"])
def read_root() -> dict[str, str]:
    """Welcome endpoint returning application metadata."""
    return {
        "application": settings.APP_NAME,
        "message": "Welcome to the SmartCare Hospital Management System API.",
        "version": settings.APP_VERSION,
    }


@app.get("/api/health", tags=["Health"])
def health_check() -> JSONResponse:
    """
    Report API availability and actual MySQL database connectivity.
    Executes a real lightweight `SELECT 1` probe against MySQL.
    """
    db_connected, db_detail = check_database_connection()
    payload = {
        "status": "ok" if db_connected else "degraded",
        "api_status": "online",
        "database_status": "connected" if db_connected else "unavailable",
        "database_detail": db_detail,
        "application": settings.APP_NAME,
        "environment": settings.APP_ENV,
        "version": settings.APP_VERSION,
    }
    return JSONResponse(
        status_code=status.HTTP_200_OK if db_connected else status.HTTP_503_SERVICE_UNAVAILABLE,
        content=payload,
    )
