import { Navigate, Outlet } from 'react-router-dom';
import { LoadingIndicator } from '../components/common/LoadingIndicator';
import { useAuth } from '../context/AuthContext';
import { USER_ROLES } from '../utils/constants';

export function getHomePathForRole(role) {
  return role === USER_ROLES.DOCTOR ? '/doctor/dashboard' : '/reception/dashboard';
}

export function ProtectedRoute({ allowedRoles = [] }) {
  const { isAuthenticated, user, initializing } = useAuth();

  if (initializing) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <LoadingIndicator label="Verifying session..." />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to={getHomePathForRole(user?.role)} replace />;
  }

  return <Outlet />;
}

export function RoleRedirect() {
  const { isAuthenticated, user, initializing } = useAuth();
  if (initializing) {
    return (
      <div className="min-h-screen bg-page flex items-center justify-center">
        <LoadingIndicator label="Loading SmartCare..." />
      </div>
    );
  }
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <Navigate to={getHomePathForRole(user?.role)} replace />;
}
