import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  User,
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  LockKeyhole,
} from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { validateLoginForm } from '../../utils/validators';
import { USER_ROLES } from '../../utils/constants';

export function LoginPage() {
  const {
    isAuthenticated,
    user,
    login,
    loading,
    sessionExpiredMessage,
    clearSessionExpiredMessage,
  } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    username: '',
    password: '',
  });
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [forgotOpen, setForgotOpen] = useState(false);

  if (isAuthenticated && user) {
    const dest =
      user.role === USER_ROLES.DOCTOR ? '/doctor/dashboard' : '/reception/dashboard';
    return <Navigate to={dest} replace />;
  }

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
    if (submitError) setSubmitError('');
    if (sessionExpiredMessage) clearSessionExpiredMessage();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    const validationErrors = validateLoginForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      const signedIn = await login({
        username: form.username,
        password: form.password,
        rememberMe,
      });
      showToast(`Signed in as ${signedIn.full_name}.`, 'success');
      navigate(
        signedIn.role === USER_ROLES.DOCTOR
          ? '/doctor/dashboard'
          : '/reception/dashboard',
        { replace: true }
      );
    } catch (err) {
      setSubmitError(err.message || 'Invalid username or password.');
    }
  };

  const displayedError = submitError || sessionExpiredMessage;

  return (
    <div>
      {/* Mobile Branding */}
      <div className="lg:hidden flex items-center gap-2.5 mb-7">
        <div className="h-9 w-9 rounded-lg bg-navy-900 flex items-center justify-center">
          <ShieldCheck className="h-5 w-5 text-white" strokeWidth={1.85} />
        </div>
        <div>
          <p className="text-base font-medium text-ink leading-tight">SmartCare</p>
          <p className="text-[11px] text-ink-muted">Hospital Management</p>
        </div>
      </div>

      {/* Main Card */}
      <div className="bg-surface rounded-[10px] border border-line shadow-[var(--shadow-card)] p-6 sm:p-8">
        <div>
          <h2 className="text-[22px] font-medium text-ink tracking-tight leading-snug">
            Welcome back
          </h2>
          <p className="text-[13px] text-ink-muted mt-1 leading-relaxed">
            Sign in with your SmartCare staff username and password.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {displayedError && (
            <div
              role="alert"
              className="rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger leading-snug"
            >
              {displayedError}
            </div>
          )}

          {/* Username */}
          <div>
            <label
              htmlFor="login-username"
              className="block text-xs font-medium text-ink mb-1.5"
            >
              Username
            </label>
            <div className="relative">
              <User
                className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                id="login-username"
                type="text"
                value={form.username}
                onChange={(e) => handleChange('username', e.target.value)}
                placeholder="Enter your staff username"
                autoComplete="username"
                className={`w-full rounded-lg border bg-surface pl-9 pr-3 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:outline-none focus:ring-2 ${
                  errors.username
                    ? 'border-danger focus:border-danger focus:ring-danger/15'
                    : 'border-line hover:border-[#cfd7e2] focus:border-teal-600 focus:ring-teal-600/15'
                }`}
              />
            </div>
            {errors.username && (
              <p className="mt-1 text-xs text-danger">{errors.username}</p>
            )}
          </div>

          {/* Password */}
          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-medium text-ink mb-1.5"
            >
              Password
            </label>
            <div className="relative">
              <Lock
                className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.75}
              />
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
                placeholder="Enter your password"
                autoComplete="current-password"
                className={`w-full rounded-lg border bg-surface pl-9 pr-10 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 transition-colors focus:outline-none focus:ring-2 ${
                  errors.password
                    ? 'border-danger focus:border-danger focus:ring-danger/15'
                    : 'border-line hover:border-[#cfd7e2] focus:border-teal-600 focus:ring-teal-600/15'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded text-ink-muted hover:text-ink transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" strokeWidth={1.75} />
                ) : (
                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                )}
              </button>
            </div>
            {errors.password && (
              <p className="mt-1 text-xs text-danger">{errors.password}</p>
            )}
          </div>

          {/* Remember Me & Forgot Password */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-line text-teal-600 focus:ring-teal-600/25"
              />
              <span>Remember me</span>
            </label>

            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs font-medium text-teal-600 hover:text-teal-700 transition-colors"
            >
              Forgot password?
            </button>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={loading}
            disabled={loading}
            iconRight={ArrowRight}
            className="w-full"
          >
            Sign in
          </Button>
        </form>

        {/* Security / Privacy notice */}
        <div className="mt-6 pt-5 border-t border-line flex items-start gap-2 text-[11px] text-ink-muted leading-relaxed">
          <LockKeyhole className="h-3.5 w-3.5 text-ink-muted shrink-0 mt-0.5" strokeWidth={1.75} />
          <p>
            Authorized hospital personnel only. Authentication is verified by the
            SmartCare backend using signed JWT tokens.
          </p>
        </div>
      </div>

      <p className="mt-4 text-center text-xs text-ink-muted">
        <Link to="/design-system" className="hover:text-ink transition-colors">
          View SmartCare Design System
        </Link>
      </p>

      {/* Forgot Password Help Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="Password Assistance"
        subtitle="Staff accounts are managed by your SmartCare system administrator."
        size="sm"
        footer={
          <Button variant="primary" onClick={() => setForgotOpen(false)}>
            Got it
          </Button>
        }
      >
        <p className="text-xs text-ink-muted leading-relaxed">
          Self-service password reset is not yet enabled on the backend. Please contact
          your hospital administrator to update or provision a Reception or Doctor
          account securely using the backend CLI utility.
        </p>
      </Modal>
    </div>
  );
}
