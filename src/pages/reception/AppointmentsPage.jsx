import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  UserPlus,
  Users,
  CalendarPlus,
  CheckCircle2,
  Search,
  Printer,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { Input } from '../../components/forms/Input';
import { Select } from '../../components/forms/Select';
import { DataTable } from '../../components/tables/DataTable';
import { appointmentService, doctorService, patientService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { APPOINTMENT_STATUS, GENDERS, TIME_SLOTS } from '../../utils/constants';
import {
  capitalize,
  formatCurrency,
  formatDate,
  formatTime,
  getTodayISO,
} from '../../utils/formatters';

function toApiTime(slot) {
  if (!slot) return '';
  return slot.length === 5 ? `${slot}:00` : slot;
}

export function AppointmentsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { showToast } = useToast();

  const today = getTodayISO();
  const [patientMode, setPatientMode] = useState(() =>
    searchParams.get('patient') ? 'existing' : 'new'
  );
  const [ageOrDobMode, setAgeOrDobMode] = useState('age');

  const [activeDoctors, setActiveDoctors] = useState([]);
  const [todaysBookings, setTodaysBookings] = useState([]);
  const [loadingInit, setLoadingInit] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState(null);

  const [newPatient, setNewPatient] = useState({
    full_name: '',
    age: '',
    date_of_birth: '',
    gender: 'male',
    mobile_number: '',
    address: '',
    emergency_contact: '',
  });

  // Existing patient search
  const [patientSearch, setPatientSearch] = useState('');
  const debouncedPatientSearch = useDebounce(patientSearch, 250);
  const [matchingPatients, setMatchingPatients] = useState([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);

  const [appointment, setAppointment] = useState({
    doctor_id: '',
    appointment_date: today,
    time_slot: TIME_SLOTS[2],
    reason: '',
    consultation_fee: '',
  });

  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [lastBooking, setLastBooking] = useState(null);

  const loadReferenceData = useCallback(async () => {
    try {
      const [docsRes, todayRes] = await Promise.all([
        doctorService.list({ is_active: true, page: 1, page_size: 100 }),
        appointmentService.getToday(),
      ]);
      const docs = docsRes.items || [];
      setActiveDoctors(docs);
      setTodaysBookings(todayRes.items || []);
      setAppointment((prev) => {
        if (prev.doctor_id || docs.length === 0) return prev;
        return {
          ...prev,
          doctor_id: String(docs[0].id),
          consultation_fee: String(docs[0].consultation_fee ?? ''),
        };
      });
    } catch (err) {
      setSubmitError(err.message || 'Unable to load doctors or today’s bookings.');
    } finally {
      setLoadingInit(false);
    }
  }, []);

  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  // Pre-select patient when navigated via ?patient=<id>
  useEffect(() => {
    const preId = searchParams.get('patient');
    if (!preId) return;
    patientService
      .getById(preId)
      .then((p) => {
        setSelectedPatient(p);
        setPatientMode('existing');
      })
      .catch(() => {
        // Ignore invalid pre-select ID
      });
  }, [searchParams]);

  // Search existing patients via backend API
  useEffect(() => {
    if (patientMode !== 'existing') return undefined;
    let cancelled = false;
    setSearchingPatients(true);
    patientService
      .list({
        search: debouncedPatientSearch.trim() || undefined,
        is_active: true,
        page: 1,
        page_size: 6,
      })
      .then((res) => {
        if (!cancelled) setMatchingPatients(res.items || []);
      })
      .catch(() => {
        if (!cancelled) setMatchingPatients([]);
      })
      .finally(() => {
        if (!cancelled) setSearchingPatients(false);
      });
    return () => {
      cancelled = true;
    };
  }, [patientMode, debouncedPatientSearch]);

  const selectedDoctor =
    activeDoctors.find((d) => String(d.id) === String(appointment.doctor_id)) || null;

  const handleDoctorChange = (doctorId) => {
    const doc = activeDoctors.find((d) => String(d.id) === String(doctorId));
    setAppointment((prev) => ({
      ...prev,
      doctor_id: doctorId,
      consultation_fee: doc ? String(doc.consultation_fee ?? '') : prev.consultation_fee,
    }));
    if (errors.doctor_id) setErrors((prev) => ({ ...prev, doctor_id: '' }));
  };

  const resetForms = () => {
    setNewPatient({
      full_name: '',
      age: '',
      date_of_birth: '',
      gender: 'male',
      mobile_number: '',
      address: '',
      emergency_contact: '',
    });
    setSelectedPatient(null);
    setPatientSearch('');
    setAppointment((prev) => ({
      ...prev,
      reason: '',
      appointment_date: today,
    }));
    setErrors({});
    setSubmitError('');
  };

  const handleSubmitNew = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const nextErrors = {};
    if (!newPatient.full_name.trim()) nextErrors.full_name = 'Full name is required.';
    if (ageOrDobMode === 'age') {
      if (newPatient.age === '' || Number(newPatient.age) < 0 || Number(newPatient.age) > 150) {
        nextErrors.age = 'Enter a valid age (0–150).';
      }
    } else if (!newPatient.date_of_birth) {
      nextErrors.date_of_birth = 'Select date of birth.';
    }
    if (!newPatient.mobile_number.trim()) nextErrors.mobile_number = 'Mobile number is required.';
    if (!appointment.doctor_id) nextErrors.doctor_id = 'Select an active doctor.';
    if (!appointment.appointment_date) nextErrors.appointment_date = 'Select date.';
    if (!appointment.time_slot) nextErrors.time_slot = 'Select time.';
    if (!appointment.reason.trim()) nextErrors.reason = 'Reason for visit is required.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      showToast('Please fill in the required fields.', 'error');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    let createdPatient = null;
    try {
      // Step 1: Register patient in MySQL
      const patientPayload = {
        full_name: newPatient.full_name.trim(),
        gender: newPatient.gender,
        mobile_number: newPatient.mobile_number.trim(),
        address: newPatient.address.trim() || null,
        emergency_contact: newPatient.emergency_contact.trim() || null,
        ...(ageOrDobMode === 'dob'
          ? { date_of_birth: newPatient.date_of_birth }
          : { age: Number(newPatient.age) }),
      };
      const patientRes = await patientService.create(patientPayload);
      createdPatient = patientRes.patient;
      if (patientRes.warning) {
        showToast(patientRes.warning, 'warning');
      }

      // Step 2: Book appointment referencing backend patient.id & doctor.id
      const aptPayload = {
        patient_id: createdPatient.id,
        doctor_id: Number(appointment.doctor_id),
        appointment_date: appointment.appointment_date,
        appointment_time: toApiTime(appointment.time_slot),
        reason: appointment.reason.trim(),
        ...(appointment.consultation_fee !== ''
          ? { consultation_fee: Number(appointment.consultation_fee).toFixed(2) }
          : {}),
      };
      const createdAppt = await appointmentService.create(aptPayload);

      setLastBooking({ patient: createdPatient, appointment: createdAppt });
      showToast(
        `Registered ${createdPatient.full_name} (${createdPatient.patient_code}) & booked ${createdAppt.appointment_code}.`,
        'success'
      );
      resetForms();
      await loadReferenceData();
    } catch (err) {
      if (createdPatient) {
        // Patient was already saved — switch to Existing Patient so retry books
        // without trying to register the same patient a second time.
        setSelectedPatient(createdPatient);
        setPatientMode('existing');
        setSubmitError(
          `Patient ${createdPatient.full_name} (${createdPatient.patient_code}) was registered, but booking failed: ${err.message} Pick another time slot and click Book Appointment.`
        );
      } else {
        setSubmitError(err.message || 'Unable to register patient and book appointment.');
      }
      showToast(err.message || 'Booking failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitExisting = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const nextErrors = {};
    if (!selectedPatient) nextErrors.patient_id = 'Select an existing patient first.';
    if (!appointment.doctor_id) nextErrors.doctor_id = 'Select an active doctor.';
    if (!appointment.appointment_date) nextErrors.appointment_date = 'Select date.';
    if (!appointment.time_slot) nextErrors.time_slot = 'Select time.';
    if (!appointment.reason.trim()) nextErrors.reason = 'Reason for visit is required.';

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      showToast('Please select a patient and fill required fields.', 'error');
      return;
    }

    setSubmitting(true);
    setSubmitError('');
    try {
      const createdAppt = await appointmentService.create({
        patient_id: selectedPatient.id,
        doctor_id: Number(appointment.doctor_id),
        appointment_date: appointment.appointment_date,
        appointment_time: toApiTime(appointment.time_slot),
        reason: appointment.reason.trim(),
        ...(appointment.consultation_fee !== ''
          ? { consultation_fee: Number(appointment.consultation_fee).toFixed(2) }
          : {}),
      });
      setLastBooking({ patient: selectedPatient, appointment: createdAppt });
      showToast(
        `Appointment ${createdAppt.appointment_code} booked for ${selectedPatient.full_name}.`,
        'success'
      );
      resetForms();
      await loadReferenceData();
    } catch (err) {
      setSubmitError(err.message || 'Unable to book appointment.');
      showToast(err.message || 'Booking failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleComplete = async (apt) => {
    setUpdatingId(apt.id);
    try {
      await appointmentService.updateStatus(apt.id, APPOINTMENT_STATUS.COMPLETED);
      showToast(`${apt.appointment_code} marked Completed.`, 'success');
      await loadReferenceData();
    } catch (err) {
      showToast(err.message || 'Unable to update status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const recentColumns = [
    {
      key: 'appointment_code',
      label: 'Appointment #',
      render: (a) => (
        <span className="inline-flex min-w-[52px] justify-center rounded-md bg-navy-900 px-2 py-1 text-xs font-medium text-white tabular-nums whitespace-nowrap">
          {a.appointment_code}
        </span>
      ),
    },
    {
      key: 'patient_name',
      label: 'Patient',
      render: (a) => (
        <div>
          <p className="text-sm font-medium text-ink">{a.patient_name}</p>
          <p className="text-[11px] text-ink-muted tabular-nums">ID #{a.patient_id}</p>
        </div>
      ),
    },
    {
      key: 'doctor_name',
      label: 'Doctor',
      render: (a) => <span className="text-[13px] text-ink">{a.doctor_name}</span>,
    },
    {
      key: 'appointment_time',
      label: 'Time',
      render: (a) => (
        <span className="text-xs text-ink-muted tabular-nums">
          {formatTime(a.appointment_time)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (a) =>
        a.status === APPOINTMENT_STATUS.ONGOING ? (
          <Button
            size="xs"
            variant="softTeal"
            loading={updatingId === a.id}
            disabled={updatingId === a.id}
            onClick={() => handleComplete(a)}
          >
            Mark Completed
          </Button>
        ) : (
          <Button
            size="xs"
            variant="ghost"
            onClick={() => navigate(`/reception/patients/${a.patient_id}`)}
          >
            View
          </Button>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Appointments & Patient Registration"
        subtitle="Register a new patient and book an appointment in one step, or book for an existing patient."
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Appointments & Registration' },
        ]}
      />

      {/* Mode Switcher */}
      <div className="mb-5 grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
        <button
          type="button"
          onClick={() => {
            setPatientMode('new');
            setErrors({});
            setSubmitError('');
          }}
          className={`flex items-center gap-3 rounded-[10px] border px-4 py-3 text-left transition-colors ${
            patientMode === 'new'
              ? 'border-teal-600 bg-teal-50/70'
              : 'border-line bg-surface hover:bg-[#F9FAFB]'
          }`}
        >
          <div
            className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
              patientMode === 'new'
                ? 'bg-teal-600 text-white'
                : 'bg-[#F4F7FA] text-ink-muted'
            }`}
          >
            <UserPlus className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-ink">New Patient</p>
            <p className="text-xs text-ink-muted">Register &amp; book together</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setPatientMode('existing');
            setErrors({});
            setSubmitError('');
          }}
          className={`flex items-center gap-3 rounded-[10px] border px-4 py-3 text-left transition-colors ${
            patientMode === 'existing'
              ? 'border-teal-600 bg-teal-50/70'
              : 'border-line bg-surface hover:bg-[#F9FAFB]'
          }`}
        >
          <div
            className={`h-9 w-9 rounded-lg flex items-center justify-center shrink-0 ${
              patientMode === 'existing'
                ? 'bg-teal-600 text-white'
                : 'bg-[#F4F7FA] text-ink-muted'
            }`}
          >
            <Users className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-ink">Existing Patient</p>
            <p className="text-xs text-ink-muted">Search &amp; book visit</p>
          </div>
        </button>
      </div>

      {/* Confirmation Banner */}
      {lastBooking && (
        <Card className="mb-5 border-success-border bg-success-soft">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-success shrink-0 mt-0.5" />
              <div className="text-sm space-y-0.5">
                <p className="font-medium text-ink">
                  Appointment Confirmed —{' '}
                  <span className="tabular-nums">{lastBooking.appointment.appointment_code}</span>
                </p>
                <p className="text-xs text-ink-muted">
                  <strong className="text-ink">{lastBooking.patient.full_name}</strong> (
                  {lastBooking.patient.patient_code}) ·{' '}
                  {lastBooking.appointment.doctor?.full_name} ·{' '}
                  {formatDate(lastBooking.appointment.appointment_date)} at{' '}
                  {formatTime(lastBooking.appointment.appointment_time)} · Fee:{' '}
                  {formatCurrency(lastBooking.appointment.consultation_fee, 'INR')} · Status:{' '}
                  <strong className="text-teal-600">{lastBooking.appointment.status}</strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button size="xs" variant="outline" icon={Printer} onClick={() => window.print()}>
                Print Slip
              </Button>
              <Button
                size="xs"
                variant="primary"
                iconRight={ArrowRight}
                onClick={() => navigate('/reception/queue')}
              >
                Live Queue
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Booking Form */}
      <Card className="mb-5">
        {loadingInit ? (
          <div className="py-12">
            <LoadingIndicator label="Loading doctors and schedule..." />
          </div>
        ) : (
          <form
            onSubmit={patientMode === 'new' ? handleSubmitNew : handleSubmitExisting}
            noValidate
            className="space-y-6"
          >
            {submitError && (
              <div
                role="alert"
                className="rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
              >
                {submitError}
              </div>
            )}

            {patientMode === 'new' ? (
              <div>
                <CardHeader
                  title="Patient Details"
                  subtitle="A unique Patient Code (PAT-YYYY-XXXX) is generated automatically by the backend"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Input
                    label="Full Name"
                    required
                    placeholder="e.g., Aarav Patel"
                    value={newPatient.full_name}
                    onChange={(e) => setNewPatient((p) => ({ ...p, full_name: e.target.value }))}
                    error={errors.full_name}
                  />

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-ink">
                        {ageOrDobMode === 'age' ? 'Age (Years)' : 'Date of Birth'}{' '}
                        <span className="text-danger">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setAgeOrDobMode((m) => (m === 'age' ? 'dob' : 'age'))}
                        className="text-[11px] font-medium text-teal-600 hover:text-teal-700"
                      >
                        Use {ageOrDobMode === 'age' ? 'DOB' : 'Age'}
                      </button>
                    </div>
                    {ageOrDobMode === 'age' ? (
                      <Input
                        type="number"
                        min="0"
                        max="150"
                        placeholder="e.g., 34"
                        value={newPatient.age}
                        onChange={(e) => setNewPatient((p) => ({ ...p, age: e.target.value }))}
                        error={errors.age}
                      />
                    ) : (
                      <Input
                        type="date"
                        max={today}
                        value={newPatient.date_of_birth}
                        onChange={(e) =>
                          setNewPatient((p) => ({ ...p, date_of_birth: e.target.value }))
                        }
                        error={errors.date_of_birth}
                      />
                    )}
                  </div>

                  <Select
                    label="Gender"
                    required
                    options={GENDERS}
                    value={newPatient.gender}
                    onChange={(e) => setNewPatient((p) => ({ ...p, gender: e.target.value }))}
                  />
                  <Input
                    label="Mobile Number"
                    required
                    placeholder="+919800000000"
                    value={newPatient.mobile_number}
                    onChange={(e) =>
                      setNewPatient((p) => ({ ...p, mobile_number: e.target.value }))
                    }
                    error={errors.mobile_number}
                  />
                  <Input
                    label="Address"
                    placeholder="Street, area, city"
                    value={newPatient.address}
                    onChange={(e) => setNewPatient((p) => ({ ...p, address: e.target.value }))}
                  />
                  <Input
                    label="Emergency Contact (Optional)"
                    placeholder="Name & mobile number"
                    value={newPatient.emergency_contact}
                    onChange={(e) =>
                      setNewPatient((p) => ({ ...p, emergency_contact: e.target.value }))
                    }
                  />
                </div>
              </div>
            ) : (
              <div>
                <CardHeader
                  title="Find Existing Patient"
                  subtitle="Search backend records by Patient Code, name, or mobile number"
                />
                <div className="relative mb-3 max-w-lg">
                  <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={(e) => setPatientSearch(e.target.value)}
                    placeholder="Search PAT-2026-0001, name, or mobile..."
                    className="w-full rounded-lg border border-line bg-surface pl-9 pr-9 py-2 text-sm text-ink focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                  />
                  {searchingPatients && (
                    <Loader2 className="h-4 w-4 animate-spin text-teal-600 absolute right-3 top-1/2 -translate-y-1/2" />
                  )}
                </div>

                {matchingPatients.length === 0 ? (
                  <p className="text-xs text-ink-muted mb-3">
                    {searchingPatients
                      ? 'Searching patients...'
                      : 'No matching active patients found.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 mb-3">
                    {matchingPatients.map((p) => {
                      const active = selectedPatient?.id === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSelectedPatient(p);
                            setErrors((prev) => ({ ...prev, patient_id: '' }));
                          }}
                          className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-teal-600 bg-teal-50/70'
                              : 'border-line bg-[#F9FAFB] hover:bg-surface'
                          }`}
                        >
                          <p className="text-sm font-medium text-ink truncate">{p.full_name}</p>
                          <p className="text-[11px] text-ink-muted tabular-nums">
                            {p.patient_code} · {p.mobile_number}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}

                {errors.patient_id && (
                  <p className="text-xs text-danger mb-2">{errors.patient_id}</p>
                )}

                {selectedPatient && (
                  <div className="rounded-lg border border-teal-100 bg-teal-50/50 p-3.5 text-xs grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <p className="text-ink-muted">Patient Name</p>
                      <p className="font-medium text-ink mt-0.5">{selectedPatient.full_name}</p>
                    </div>
                    <div>
                      <p className="text-ink-muted">Patient ID</p>
                      <p className="font-medium text-ink tabular-nums mt-0.5">
                        {selectedPatient.patient_code}
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-muted">Age / Gender</p>
                      <p className="font-medium text-ink capitalize mt-0.5">
                        {selectedPatient.age != null ? `${selectedPatient.age} yrs` : '—'} ·{' '}
                        {capitalize(selectedPatient.gender || '—')}
                      </p>
                    </div>
                    <div>
                      <p className="text-ink-muted">Mobile</p>
                      <p className="font-medium text-ink tabular-nums mt-0.5">
                        {selectedPatient.mobile_number}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Appointment Details */}
            <div className="pt-5 border-t border-line">
              <CardHeader
                title="Appointment Details"
                subtitle="Status will be set to ONGOING and added to the selected doctor's queue"
              />
              {activeDoctors.length === 0 ? (
                <div className="rounded-lg border border-warning-border bg-warning-soft px-3.5 py-2.5 text-xs text-warning">
                  No active doctors found. Add or activate a doctor in{' '}
                  <button
                    type="button"
                    className="underline font-medium"
                    onClick={() => navigate('/reception/doctors')}
                  >
                    Manage Doctors
                  </button>{' '}
                  first.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Select
                    label="Select Doctor"
                    required
                    value={appointment.doctor_id}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    options={activeDoctors.map((d) => ({
                      value: String(d.id),
                      label: `${d.full_name} (${d.department})`,
                    }))}
                    error={errors.doctor_id}
                  />
                  <Input
                    label="Appointment Date"
                    type="date"
                    required
                    min={today}
                    value={appointment.appointment_date}
                    onChange={(e) =>
                      setAppointment((p) => ({ ...p, appointment_date: e.target.value }))
                    }
                    error={errors.appointment_date}
                  />
                  <Select
                    label="Appointment Time"
                    required
                    value={appointment.time_slot}
                    onChange={(e) =>
                      setAppointment((p) => ({ ...p, time_slot: e.target.value }))
                    }
                    options={TIME_SLOTS.map((s) => ({ value: s, label: formatTime(s) }))}
                    error={errors.time_slot}
                  />
                  <Input
                    label="Consultation Fee (INR)"
                    type="number"
                    min="0"
                    step="0.01"
                    value={appointment.consultation_fee}
                    onChange={(e) =>
                      setAppointment((p) => ({ ...p, consultation_fee: e.target.value }))
                    }
                    hint={
                      selectedDoctor
                        ? `Standard: ${formatCurrency(selectedDoctor.consultation_fee, 'INR')}`
                        : ''
                    }
                    inputClassName="tabular-nums"
                  />
                  <Input
                    label="Reason for Visit"
                    required
                    placeholder="e.g., Fever and cough, blood pressure review, routine checkup"
                    className="md:col-span-2 lg:col-span-4"
                    value={appointment.reason}
                    onChange={(e) =>
                      setAppointment((p) => ({ ...p, reason: e.target.value }))
                    }
                    error={errors.reason}
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-line">
              <Button variant="outline" disabled={submitting} onClick={resetForms}>
                Clear
              </Button>
              <Button
                type="submit"
                variant="secondary"
                size="lg"
                loading={submitting}
                disabled={submitting || activeDoctors.length === 0}
                icon={patientMode === 'new' ? UserPlus : CalendarPlus}
              >
                {patientMode === 'new'
                  ? 'Register Patient & Book Appointment'
                  : 'Book Appointment'}
              </Button>
            </div>
          </form>
        )}
      </Card>

      {/* Today's Booked Visits */}
      <Card>
        <CardHeader
          title="Today's Booked Visits"
          subtitle="Live data from MySQL — click Mark Completed once consultation finishes"
          action={
            <Button
              variant="ghost"
              size="xs"
              iconRight={ArrowRight}
              onClick={() => navigate('/reception/queue')}
            >
              Open Live Queue
            </Button>
          }
        />
        <DataTable
          columns={recentColumns}
          data={todaysBookings}
          dense
          emptyTitle="No appointments booked today yet"
          emptyDescription="Use the form above to register and book a patient."
        />
      </Card>
    </div>
  );
}
