# SmartCare — Hospital Management System (Frontend)

Modern, responsive React frontend for **SmartCare**, designed with a modular architecture ready for future **Python FastAPI + MySQL + SQLAlchemy** integration.

## Initial Scope
1. **Authentication Module** (Role-based sign-in for Receptionist & Doctor)
2. **Reception Module**
3. **Doctor Module**

## Tech Stack
- **React.js** (JSX) + **Vite**
- **Tailwind CSS** (v4 with custom Navy & Teal theme tokens)
- **React Router DOM**
- **Lucide React**
- **Axios** (configured with JWT interceptor & mock-mode toggle)

## Folder Structure
```text
src/
├── assets/                 # Static assets, logos, illustrations
├── components/
│   ├── common/             # Shared UI (Button, Card, Badge, Modal, DataTable, Tabs, Toast, etc.)
│   ├── forms/              # Reusable form controls (Input, Select, Textarea, DatePicker, SearchBar)
│   └── layout/             # Shared layout chrome (Sidebar, Topbar, UserMenu, MobileDrawer)
├── context/                # React Context providers (Auth, Toast, AppData/Store)
├── data/                   # Realistic mock datasets matching future FastAPI schemas
├── hooks/                  # Custom hooks (useAuth, useDebounce, usePagination, useToast)
├── layouts/                # Role-specific shells (AuthLayout, ReceptionLayout, DoctorLayout)
├── pages/
│   ├── auth/               # Login page
│   ├── reception/          # Reception module pages (1 file per page)
│   └── doctor/             # Doctor module pages (1 file per page)
├── routes/                 # AppRoutes, ProtectedRoute, RoleRedirect
├── services/               # Axios api client + domain services (auth, patients, appointments, etc.)
└── utils/                  # Constants, formatters, validators, CSV/print helpers
```

## Environment Variables
Copy `.env.example` to `.env`:
```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
VITE_USE_MOCK_API=true
```
When the FastAPI backend is ready, set `VITE_USE_MOCK_API=false` and point `VITE_API_BASE_URL` to your running API.

## Commands
```bash
npm install
npm run dev
npm run build
npm run preview
```
