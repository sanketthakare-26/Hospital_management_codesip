export function isValidEmail(email) {
  if (!email) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function isValidPhone(phone) {
  if (!phone) return false;
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15;
}

export function validatePatientForm(values) {
  const errors = {};
  if (!values.first_name?.trim()) errors.first_name = 'First name is required.';
  if (!values.last_name?.trim()) errors.last_name = 'Last name is required.';
  if (!values.dob) errors.dob = 'Date of birth is required.';
  if (!values.gender) errors.gender = 'Please select gender.';
  if (!values.phone?.trim()) {
    errors.phone = 'Phone number is required.';
  } else if (!isValidPhone(values.phone)) {
    errors.phone = 'Enter a valid phone number.';
  }
  if (values.email && !isValidEmail(values.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!values.emergency_contact_name?.trim()) {
    errors.emergency_contact_name = 'Emergency contact name is required.';
  }
  if (!values.emergency_contact_phone?.trim()) {
    errors.emergency_contact_phone = 'Emergency contact phone is required.';
  } else if (!isValidPhone(values.emergency_contact_phone)) {
    errors.emergency_contact_phone = 'Enter a valid emergency phone number.';
  }
  return errors;
}

export function validateAppointmentForm(values) {
  const errors = {};
  if (!values.patient_id) errors.patient_id = 'Please select a patient.';
  if (!values.doctor_id) errors.doctor_id = 'Please select a doctor.';
  if (!values.appointment_date) errors.appointment_date = 'Date is required.';
  if (!values.time_slot) errors.time_slot = 'Please select a time slot.';
  if (!values.reason?.trim()) errors.reason = 'Reason for visit is required.';
  return errors;
}

export function validateLoginForm(values) {
  const errors = {};
  if (!values.username?.trim()) {
    errors.username = 'Username is required.';
  }
  if (!values.password?.trim()) {
    errors.password = 'Password is required.';
  }
  return errors;
}
