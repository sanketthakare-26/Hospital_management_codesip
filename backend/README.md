# SmartCare Hospital Management System — Backend Foundation

FastAPI + MySQL + SQLAlchemy backend foundation for **SmartCare HMS**.

> **Scope:** Foundation setup only (configuration, database session layer, CORS, centralized error handling, `GET /`, and `GET /api/health`). Application models, auth, and CRUD endpoints will be added in subsequent phases.

## Requirements
- **Python:** 3.11+ (verified on Python 3.13)
- **MySQL:** MySQL Server 8.0+ (or compatible MariaDB)

## Windows Setup

### 1. Navigate to the backend folder
```powershell
cd backend
```

### 2. Create and activate a virtual environment
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
```
*(If PowerShell blocks script execution, run `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` once, or use Command Prompt: `.venv\Scripts\activate.bat`.)*

### 3. Install dependencies
```powershell
pip install --upgrade pip
pip install -r requirements.txt
```

### 4. Prepare MySQL database
Install MySQL Server 8.0 on Windows (via MySQL Installer), start the MySQL service, then open MySQL Shell / Workbench / CLI and run:

```sql
CREATE DATABASE smartcare_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

*(Optional dedicated user)*:
```sql
CREATE USER 'smartcare_user'@'localhost' IDENTIFIED BY 'YourStrongPasswordHere';
GRANT ALL PRIVILEGES ON smartcare_db.* TO 'smartcare_user'@'localhost';
FLUSH PRIVILEGES;
```

### 5. Configure environment variables
Copy `.env.example` to `.env` and fill in your real MySQL credentials and a strong secret key:

```powershell
Copy-Item .env.example .env
```

Generate a secure random secret key:
```powershell
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

> Never commit `.env` to Git. It is already listed in `.gitignore`.

### 6. Start the FastAPI server
```powershell
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### 7. Verify endpoints
- **Root:** [http://127.0.0.1:8000/](http://127.0.0.1:8000/)
- **Health check (with live MySQL ping):** [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)
- **Swagger UI:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- **ReDoc:** [http://127.0.0.1:8000/redoc](http://127.0.0.1:8000/redoc)

Quick test from PowerShell:
```powershell
curl.exe http://127.0.0.1:8000/
curl.exe http://127.0.0.1:8000/api/health
```

> When MySQL is running and `.env` credentials are valid, `/api/health` returns **HTTP 200** with `"database_status": "connected"`. When MySQL is unavailable or misconfigured, it accurately returns **HTTP 503** with `"database_status": "unavailable"`.

## Folder Structure
```text
backend/
├── app/
│   ├── __init__.py
│   ├── main.py
│   ├── core/
│   │   ├── __init__.py
│   │   ├── config.py
│   │   ├── database.py
│   │   └── security.py
│   ├── models/
│   ├── schemas/
│   ├── routers/
│   ├── services/
│   ├── dependencies/
│   └── utils/
├── migrations/
├── requirements.txt
├── .env
├── .env.example
├── .gitignore
└── README.md
```
