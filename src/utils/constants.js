export const USER_ROLES = {
  RECEPTION: 'RECEPTION',
  DOCTOR: 'DOCTOR',
};

export const APPOINTMENT_STATUS = {
  ONGOING: 'ONGOING',
  COMPLETED: 'COMPLETED',
};

/**
 * Normalizes any appointment status string to the backend's two-status system.
 */
export function normalizeAppointmentStatus(status) {
  return String(status || '').toUpperCase() === APPOINTMENT_STATUS.COMPLETED
    ? APPOINTMENT_STATUS.COMPLETED
    : APPOINTMENT_STATUS.ONGOING;
}

export const INVOICE_STATUS = {
  PAID: 'PAID',
  PENDING: 'PENDING',
  PARTIAL: 'PARTIAL',
  FAILED: 'FAILED',
  VOID: 'VOID',
};

export const PAYMENT_METHODS = {
  CASH: 'CASH',
  ONLINE: 'ONLINE',
};

export const DOCTOR_AVAILABILITY = {
  AVAILABLE: 'available',
  IN_SESSION: 'in_session',
  ON_BREAK: 'on_break',
  OFF_DUTY: 'off_duty',
};

export const VISIT_TYPES = [
  { value: 'new', label: 'New Consultation' },
  { value: 'follow_up', label: 'Follow-Up' },
  { value: 'walk_in', label: 'Walk-In' },
  { value: 'emergency', label: 'Priority / Urgent' },
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const GENDERS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'other', label: 'Other' },
];

export const DEPARTMENTS = [
  'General Medicine',
  'Cardiology',
  'Pediatrics',
  'Orthopedics',
  'Dermatology',
  'Neurology',
  'ENT',
];

/**
 * Currency configuration — Indian Rupee (INR ₹) only.
 */
export const CURRENCIES = {
  INR: { code: 'INR', symbol: '₹', label: 'Indian Rupee (INR)', rateFromINR: 1, locale: 'en-IN' },
};

export const CURRENCY_LIST = Object.values(CURRENCIES);

export const STATUS_META = {
  // Simplified Appointment / Patient statuses (case-insensitive via lookup helper)
  ONGOING: { label: 'Ongoing', tone: 'teal' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  ongoing: { label: 'Ongoing', tone: 'teal' },
  completed: { label: 'Completed', tone: 'green' },
  // Legacy fallback labels
  pending: { label: 'Pending', tone: 'amber' },
  accepted: { label: 'Ongoing', tone: 'teal' },
  declined: { label: 'Declined', tone: 'red' },
  scheduled: { label: 'Ongoing', tone: 'teal' },
  waiting: { label: 'Ongoing', tone: 'teal' },
  in_consultation: { label: 'Ongoing', tone: 'teal' },
  cancelled: { label: 'Cancelled', tone: 'slate' },
  no_show: { label: 'No Show', tone: 'red' },
  // Invoice & Payment statuses
  PENDING: { label: 'Pending', tone: 'amber' },
  PARTIAL: { label: 'Partial', tone: 'blue' },
  PAID: { label: 'Paid', tone: 'green' },
  FAILED: { label: 'Failed', tone: 'red' },
  VOID: { label: 'Void', tone: 'slate' },
  partial: { label: 'Partial', tone: 'blue' },
  paid: { label: 'Paid', tone: 'green' },
  failed: { label: 'Failed', tone: 'red' },
  void: { label: 'Void', tone: 'slate' },
  // Doctor availability
  available: { label: 'Available', tone: 'green' },
  in_session: { label: 'In Session', tone: 'teal' },
  on_break: { label: 'On Break', tone: 'amber' },
  off_duty: { label: 'Off Duty', tone: 'slate' },
  // Priority
  normal: { label: 'Normal', tone: 'slate' },
  urgent: { label: 'Urgent', tone: 'red' },
  // Consultation & Lab Orders
  draft: { label: 'Draft', tone: 'amber' },
  issued: { label: 'Issued', tone: 'green' },
  ordered: { label: 'Ordered', tone: 'blue' },
  sample_collected: { label: 'Sample Collected', tone: 'teal' },
  active: { label: 'Active', tone: 'green' },
  inactive: { label: 'Inactive', tone: 'slate' },
};

export const TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
];

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'smartcare_auth_token',
  AUTH_USER: 'smartcare_auth_user',
  CURRENCY: 'smartcare_currency',
};

export const DEFAULT_TAX_RATE = 5; // 5% GST percentage sent to backend as tax_rate
