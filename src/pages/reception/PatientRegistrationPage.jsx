import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, UserPlus, X } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/forms/Input';
import { Select } from '../../components/forms/Select';
import { Textarea } from '../../components/forms/Textarea';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { BLOOD_GROUPS, GENDERS } from '../../utils/constants';
import { calculateAge, generateMRN, getTodayISO } from '../../utils/formatters';
import { isValidEmail, isValidPhone } from '../../utils/validators';

const RELATIONSHIPS = [
  'Spouse',
  'Parent',
  'Child',
  'Sibling',
  'Relative',
  'Friend',
  'Guardian',
];

const REGISTRATION_TYPES = [
  { value: 'outpatient', label: 'Outpatient (OPD)' },
  { value: 'walk_in', label: 'Walk-In' },
  { value: 'emergency', label: 'Emergency' },
  { value: 'referral', label: 'Physician Referral' },
  { value: 'follow_up', label: 'Follow-Up' },
];

function createEmptyForm() {
  return {
    full_name: '',
    dob: '',
    gender: '',
    blood_group: 'O+',
    phone: '',
    email: '',
    address: '',
    city: '',
    state: '',
    pin_code: '',
    emergency_contact_name: '',
    emergency_contact_relationship: 'Spouse',
    emergency_contact_phone: '',
    registration_date: getTodayISO(),
    registration_type: 'outpatient',
    additional_notes: '',
  };
}

function validate(form) {
  const errors = {};
  if (!form.full_name.trim()) errors.full_name = 'Full name is required.';
  if (!form.dob) errors.dob = 'Date of birth is required.';
  if (!form.gender) errors.gender = 'Please select gender.';
  if (!form.phone.trim()) {
    errors.phone = 'Mobile number is required.';
  } else if (!isValidPhone(form.phone)) {
    errors.phone = 'Enter a valid mobile number.';
  }
  if (form.email && !isValidEmail(form.email)) {
    errors.email = 'Enter a valid email address.';
  }
  if (!form.address.trim()) errors.address = 'Address is required.';
  if (!form.city.trim()) errors.city = 'City is required.';
  if (!form.emergency_contact_name.trim()) {
    errors.emergency_contact_name = 'Emergency contact name is required.';
  }
  if (!form.emergency_contact_phone.trim()) {
    errors.emergency_contact_phone = 'Emergency mobile number is required.';
  } else if (!isValidPhone(form.emergency_contact_phone)) {
    errors.emergency_contact_phone = 'Enter a valid emergency phone number.';
  }
  if (!form.registration_date) {
    errors.registration_date = 'Registration date is required.';
  }
  return errors;
}

export function PatientRegistrationPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { patients, registerPatient } = useAppData();

  const [form, setForm] = useState(createEmptyForm);
  const [errors, setErrors] = useState({});

  const previewPatientId = useMemo(
    () => generateMRN(patients.length),
    [patients.length]
  );

  const calculatedAge = useMemo(() => {
    if (!form.dob) return '';
    const age = calculateAge(form.dob);
    return age === '—' ? '' : `${age} years`;
  }, [form.dob]);

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const persistPatient = (registerAnother) => {
    const validationErrors = validate(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      showToast('Please complete all required fields.', 'error');
      return;
    }

    const parts = form.full_name.trim().split(/\s+/);
    const first_name = parts[0] || form.full_name.trim();
    const last_name = parts.slice(1).join(' ') || '';

    const fullAddress = [
      form.address.trim(),
      form.city.trim(),
      form.state.trim(),
      form.pin_code.trim(),
    ]
      .filter(Boolean)
      .join(', ');

    const created = registerPatient({
      full_name: form.full_name.trim(),
      first_name,
      last_name,
      dob: form.dob,
      gender: form.gender,
      blood_group: form.blood_group,
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: fullAddress,
      street_address: form.address.trim(),
      city: form.city.trim(),
      state: form.state.trim(),
      pin_code: form.pin_code.trim(),
      emergency_contact_name: form.emergency_contact_name.trim(),
      emergency_contact_relationship: form.emergency_contact_relationship,
      emergency_contact_phone: form.emergency_contact_phone.trim(),
      registration_date: form.registration_date,
      registration_type: form.registration_type,
      medical_history: form.additional_notes.trim() || 'None reported',
      allergies: 'None known',
      insurance_provider: 'Self Pay',
      status: 'active',
    });

    showToast(
      `Patient ${created.full_name} registered (${created.mrn}).`,
      'success'
    );

    if (registerAnother) {
      setForm(createEmptyForm());
      setErrors({});
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    navigate(`/reception/patients/${created.id}`);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    persistPatient(false);
  };

  return (
    <div>
      <PageHeader
        title="Register Patient"
        subtitle="Create a new patient record. Patient ID is auto-generated upon saving."
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Patient Directory', to: '/reception/patients' },
          { label: 'Register Patient' },
        ]}
      />

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {/* SECTION 1: Personal Details */}
        <Card>
          <CardHeader
            title="Section 1: Personal Details"
            subtitle="Primary identification and demographic information"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Patient ID (Auto-generated)"
              value={previewPatientId}
              disabled
              hint="Assigned automatically when this record is saved."
              inputClassName="tabular-nums font-medium"
            />
            <Input
              label="Full Name"
              name="full_name"
              required
              placeholder="e.g., Aarav Patel"
              value={form.full_name}
              onChange={(e) => handleChange('full_name', e.target.value)}
              error={errors.full_name}
            />
            <Input
              label="Date of Birth"
              name="dob"
              type="date"
              required
              max={getTodayISO()}
              value={form.dob}
              onChange={(e) => handleChange('dob', e.target.value)}
              error={errors.dob}
            />
            <Input
              label="Calculated Age"
              value={calculatedAge}
              placeholder="Select Date of Birth"
              disabled
              inputClassName="tabular-nums"
            />
            <Select
              label="Gender"
              name="gender"
              required
              placeholder="Select gender"
              options={GENDERS}
              value={form.gender}
              onChange={(e) => handleChange('gender', e.target.value)}
              error={errors.gender}
            />
            <Select
              label="Blood Group"
              name="blood_group"
              options={BLOOD_GROUPS}
              value={form.blood_group}
              onChange={(e) => handleChange('blood_group', e.target.value)}
            />
          </div>
        </Card>

        {/* SECTION 2: Contact Details */}
        <Card>
          <CardHeader
            title="Section 2: Contact Details"
            subtitle="Phone, email, and residential address for communication"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Mobile Number"
              name="phone"
              required
              placeholder="+91 98000 00000"
              value={form.phone}
              onChange={(e) => handleChange('phone', e.target.value)}
              error={errors.phone}
            />
            <Input
              label="Email Address"
              name="email"
              type="email"
              placeholder="patient@example.com"
              value={form.email}
              onChange={(e) => handleChange('email', e.target.value)}
              error={errors.email}
            />
            <Input
              label="Address"
              name="address"
              required
              placeholder="Street, building, area"
              className="md:col-span-2"
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
              error={errors.address}
            />
            <Input
              label="City"
              name="city"
              required
              placeholder="e.g., Mumbai"
              value={form.city}
              onChange={(e) => handleChange('city', e.target.value)}
              error={errors.city}
            />
            <Input
              label="State"
              name="state"
              placeholder="e.g., Maharashtra"
              value={form.state}
              onChange={(e) => handleChange('state', e.target.value)}
            />
            <Input
              label="PIN Code"
              name="pin_code"
              placeholder="e.g., 400001"
              value={form.pin_code}
              onChange={(e) => handleChange('pin_code', e.target.value)}
              inputClassName="tabular-nums"
            />
          </div>
        </Card>

        {/* SECTION 3: Emergency Contact */}
        <Card>
          <CardHeader
            title="Section 3: Emergency Contact"
            subtitle="Primary contact person for urgent clinical notifications"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Contact Name"
              name="emergency_contact_name"
              required
              placeholder="Full name"
              value={form.emergency_contact_name}
              onChange={(e) => handleChange('emergency_contact_name', e.target.value)}
              error={errors.emergency_contact_name}
            />
            <Select
              label="Relationship"
              name="emergency_contact_relationship"
              options={RELATIONSHIPS}
              value={form.emergency_contact_relationship}
              onChange={(e) =>
                handleChange('emergency_contact_relationship', e.target.value)
              }
            />
            <Input
              label="Mobile Number"
              name="emergency_contact_phone"
              required
              placeholder="+91 98000 00001"
              value={form.emergency_contact_phone}
              onChange={(e) => handleChange('emergency_contact_phone', e.target.value)}
              error={errors.emergency_contact_phone}
            />
          </div>
        </Card>

        {/* SECTION 4: Registration Details */}
        <Card>
          <CardHeader
            title="Section 4: Registration Details"
            subtitle="Administrative intake date, classification, and remarks"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Registration Date"
              name="registration_date"
              type="date"
              required
              value={form.registration_date}
              onChange={(e) => handleChange('registration_date', e.target.value)}
              error={errors.registration_date}
            />
            <Select
              label="Registration Type"
              name="registration_type"
              options={REGISTRATION_TYPES}
              value={form.registration_type}
              onChange={(e) => handleChange('registration_type', e.target.value)}
            />
            <Textarea
              label="Additional Notes"
              name="additional_notes"
              rows={3}
              className="md:col-span-2"
              placeholder="Allergies, ongoing medications, referral notes, or special assistance needs..."
              value={form.additional_notes}
              onChange={(e) => handleChange('additional_notes', e.target.value)}
            />
          </div>
        </Card>

        {/* Form Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
          <Button
            variant="outline"
            icon={X}
            onClick={() => navigate('/reception/patients')}
          >
            Cancel
          </Button>
          <Button
            variant="soft"
            icon={UserPlus}
            onClick={() => persistPatient(true)}
          >
            Save and Register Another
          </Button>
          <Button type="submit" variant="primary" icon={Save}>
            Save Patient
          </Button>
        </div>
      </form>
    </div>
  );
}
