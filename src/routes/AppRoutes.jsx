import { Navigate, Route, Routes } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { ReceptionLayout } from '../layouts/ReceptionLayout';
import { DoctorLayout } from '../layouts/DoctorLayout';
import { ProtectedRoute, RoleRedirect } from './ProtectedRoute';
import { USER_ROLES } from '../utils/constants';

// Auth & Design Reference
import { LoginPage } from '../pages/auth/LoginPage';
import { DesignSystemPage } from '../pages/DesignSystemPage';

// Reception Simplified Workflow (6 main pages + Patient Profile detail)
import { ReceptionDashboardPage } from '../pages/reception/ReceptionDashboardPage';
import { AppointmentsPage } from '../pages/reception/AppointmentsPage';
import { PatientsDirectoryPage } from '../pages/reception/PatientsDirectoryPage';
import { PatientProfilePage } from '../pages/reception/PatientProfilePage';
import { QueueManagementPage } from '../pages/reception/QueueManagementPage';
import { BillingPage } from '../pages/reception/BillingPage';
import { DoctorsDirectoryPage } from '../pages/reception/DoctorsDirectoryPage';

// Doctor Simplified Workflow (3 main pages + Consultation & Printable Rx details)
import { DoctorDashboardPage } from '../pages/doctor/DoctorDashboardPage';
import { DoctorQueuePage } from '../pages/doctor/DoctorQueuePage';
import { DoctorPatientsPage } from '../pages/doctor/DoctorPatientsPage';
import { PatientMedicalHistoryPage } from '../pages/doctor/PatientMedicalHistoryPage';
import { ConsultationWorkspacePage } from '../pages/doctor/ConsultationWorkspacePage';
import { PrescriptionDetailPage } from '../pages/doctor/PrescriptionDetailPage';

export function AppRoutes() {
  return (
    <Routes>
      {/* Public Auth Routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>

      {/* Public Design System Reference */}
      <Route path="/design-system" element={<DesignSystemPage />} />

      {/* Reception Module */}
      <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.RECEPTION]} />}>
        <Route path="/reception" element={<ReceptionLayout />}>
          <Route index element={<Navigate to="/reception/dashboard" replace />} />
          <Route path="dashboard" element={<ReceptionDashboardPage />} />
          <Route path="appointments" element={<AppointmentsPage />} />
          <Route path="patients" element={<PatientsDirectoryPage />} />
          <Route path="patients/:id" element={<PatientProfilePage />} />
          <Route path="queue" element={<QueueManagementPage />} />
          <Route path="billing" element={<BillingPage />} />
          <Route path="doctors" element={<DoctorsDirectoryPage />} />

          {/* Clean redirects from removed separate pages */}
          <Route path="register" element={<Navigate to="/reception/appointments" replace />} />
          <Route path="patients/register" element={<Navigate to="/reception/appointments" replace />} />
          <Route path="check-in" element={<Navigate to="/reception/queue" replace />} />
        </Route>
      </Route>

      {/* Doctor Module */}
      <Route element={<ProtectedRoute allowedRoles={[USER_ROLES.DOCTOR]} />}>
        <Route path="/doctor" element={<DoctorLayout />}>
          <Route index element={<Navigate to="/doctor/dashboard" replace />} />
          <Route path="dashboard" element={<DoctorDashboardPage />} />
          <Route path="queue" element={<DoctorQueuePage />} />
          <Route path="patients" element={<DoctorPatientsPage />} />
          <Route path="patients/:id/history" element={<PatientMedicalHistoryPage />} />
          <Route path="consultation/:appointmentId" element={<ConsultationWorkspacePage />} />
          <Route path="prescriptions/:id" element={<PrescriptionDetailPage />} />

          {/* Clean redirects from removed separate pages */}
          <Route path="appointments" element={<Navigate to="/doctor/queue" replace />} />
          <Route path="consultations" element={<Navigate to="/doctor/queue" replace />} />
          <Route path="diagnosis" element={<Navigate to="/doctor/queue" replace />} />
          <Route path="prescriptions" element={<Navigate to="/doctor/patients" replace />} />
          <Route path="lab-orders" element={<Navigate to="/doctor/patients" replace />} />
          <Route path="follow-ups" element={<Navigate to="/doctor/patients" replace />} />
          <Route path="schedule" element={<Navigate to="/doctor/dashboard" replace />} />
        </Route>
      </Route>

      {/* Default & fallback redirects */}
      <Route path="/" element={<RoleRedirect />} />
      <Route path="*" element={<RoleRedirect />} />
    </Routes>
  );
}
