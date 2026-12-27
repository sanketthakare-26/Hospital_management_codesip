import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ClipboardCheck,
  AlertTriangle,
  CheckCircle2,
  ArrowRight,
  Clock,
  Info,
  Stethoscope,
  CalendarClock,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Avatar } from '../../components/common/Avatar';
import { EmptyState } from '../../components/common/EmptyState';
import { SearchField } from '../../components/forms/SearchField';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import {
  calculateAge,
  formatDate,
  formatTime,
  getFullName,
  getTodayISO,
} from '../../utils/formatters';

export function PatientCheckInPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const {
    appointments,
    patientMap,
    doctorMap,
    checkInAppointment,
  } = useAppData();

  const today = getTodayISO();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const matchingAppointments = useMemo(() => {
    const q = search.trim().toLowerCase();
    return appointments
      .filter((a) => {
        if (!q) return a.appointment_date === today;
        const p = patientMap[a.patient_id];
        return (
          (p?.mrn || '').toLowerCase().includes(q) ||
          getFullName(p).toLowerCase().includes(q) ||
          (p?.phone || '').toLowerCase().includes(q) ||
          (a.appointment_code || '').toLowerCase().includes(q) ||
          (a.token_number || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Surface eligible accepted appointments first
        const score = (item) => {
          if (item.status === APPOINTMENT_STATUS.ACCEPTED && !item.checked_in_at) return 0;
          if (item.status === APPOINTMENT_STATUS.PENDING) return 1;
          if (item.status === APPOINTMENT_STATUS.WAITING) return 2;
          return 3;
        };
        const diff = score(a) - score(b);
        return diff !== 0 ? diff : a.time_slot.localeCompare(b.time_slot);
      });
  }, [appointments, search, today, patientMap]);

  const selectedApt =
    appointments.find((a) => a.id === selectedId) || matchingAppointments[0] || null;
  const selectedPatient = selectedApt ? patientMap[selectedApt.patient_id] : null;
  const selectedDoctor = selectedApt ? doctorMap[selectedApt.doctor_id] : null;

  const isAlreadyCheckedIn = Boolean(
    selectedApt &&
      (selectedApt.checked_in_at ||
        selectedApt.status === APPOINTMENT_STATUS.WAITING ||
        selectedApt.status === APPOINTMENT_STATUS.IN_CONSULTATION ||
        selectedApt.status === APPOINTMENT_STATUS.COMPLETED)
  );
  const isAccepted = selectedApt?.status === APPOINTMENT_STATUS.ACCEPTED;
  const canCheckIn = Boolean(selectedApt && isAccepted && !isAlreadyCheckedIn);

  const handleCheckIn = () => {
    if (!selectedApt) return;
    const result = checkInAppointment(selectedApt.id);
    if (!result.ok) {
      showToast(result.error, 'error');
      return;
    }
    showToast(
      `${getFullName(selectedPatient)} checked in — Token ${result.appointment.token_number} assigned.`,
      'success'
    );
  };

  const eligibilityMessage = () => {
    if (!selectedApt) return null;
    if (isAlreadyCheckedIn) {
      return {
        tone: 'border-success-border bg-success-soft text-success',
        icon: CheckCircle2,
        text: `Already checked in with Queue Token ${selectedApt.token_number}. Duplicate check-ins are blocked.`,
      };
    }
    if (selectedApt.status === APPOINTMENT_STATUS.PENDING) {
      return {
        tone: 'border-warning-border bg-warning-soft text-warning',
        icon: Clock,
        text: 'This appointment is still Pending. It must be accepted by the doctor before check-in.',
      };
    }
    if (
      selectedApt.status === APPOINTMENT_STATUS.DECLINED ||
      selectedApt.status === APPOINTMENT_STATUS.CANCELLED
    ) {
      return {
        tone: 'border-danger-border bg-danger-soft text-danger',
        icon: AlertTriangle,
        text: `This appointment is ${selectedApt.status} and is not eligible for check-in.`,
      };
    }
    if (selectedApt.status === APPOINTMENT_STATUS.ACCEPTED) {
      return {
        tone: 'border-teal-100 bg-teal-50 text-teal-600',
        icon: Info,
        text: 'Verified Accepted appointment. Ready to generate a unique daily queue token.',
      };
    }
    return {
      tone: 'border-line bg-[#F4F7FA] text-ink-muted',
      icon: Info,
      text: 'Only valid Accepted appointments can be checked in.',
    };
  };

  const banner = eligibilityMessage();
  const BannerIcon = banner?.icon;

  return (
    <div>
      <PageHeader
        title="Patient Check-in"
        subtitle="Verify accepted appointments, prevent duplicate check-ins, and issue unique daily queue tokens."
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Patient Check-in' },
        ]}
        actions={
          <Button
            variant="outline"
            size="sm"
            iconRight={ArrowRight}
            onClick={() => navigate('/reception/queue')}
          >
            Queue Management
          </Button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT: Search & Results List */}
        <Card className="xl:col-span-5">
          <CardHeader
            title="Find Patient / Appointment"
            subtitle="Search by Patient ID, name, mobile number, or appointment ID"
          />

          <SearchField
            value={search}
            onChange={(val) => {
              setSearch(val);
              setSelectedId(null);
            }}
            placeholder="e.g., SC-2026-1001, Aarav, APT-2026..."
            className="mb-4"
          />

          {matchingAppointments.length === 0 ? (
            <EmptyState
              icon={CalendarClock}
              title="No matching appointments"
              description="Try another Patient ID, mobile number, name, or Appointment ID."
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-line border border-line rounded-lg overflow-hidden max-h-[520px] overflow-y-auto">
              {matchingAppointments.map((apt) => {
                const p = patientMap[apt.patient_id];
                const d = doctorMap[apt.doctor_id];
                const active = selectedApt?.id === apt.id;
                return (
                  <button
                    key={apt.id}
                    type="button"
                    onClick={() => setSelectedId(apt.id)}
                    className={`w-full px-3.5 py-3 text-left transition-colors ${
                      active ? 'bg-teal-50/60' : 'bg-surface hover:bg-[#F9FAFB]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">
                          {getFullName(p)}
                        </p>
                        <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
                          {p?.mrn} · {apt.appointment_code || apt.token_number}
                        </p>
                        <p className="text-[11px] text-ink-muted truncate mt-0.5">
                          {d?.full_name} · {formatDate(apt.appointment_date, 'short')}{' '}
                          {formatTime(apt.time_slot)}
                        </p>
                      </div>
                      <StatusBadge status={apt.status} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        {/* RIGHT: Appointment Summary & Check-in Action */}
        <Card className="xl:col-span-7">
          <CardHeader
            title="Appointment Summary"
            subtitle="Review identity and eligibility before issuing a queue token"
          />

          {!selectedApt || !selectedPatient ? (
            <EmptyState
              icon={ClipboardCheck}
              title="Select an appointment"
              description="Choose a patient from the search list to inspect their appointment details."
            />
          ) : (
            <div className="space-y-5">
              {/* Patient Identity */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-line">
                <div className="flex items-center gap-3.5 min-w-0">
                  <Avatar name={getFullName(selectedPatient)} size="lg" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-medium text-ink">
                        {getFullName(selectedPatient)}
                      </h3>
                      <StatusBadge status={selectedApt.status} />
                    </div>
                    <p className="text-xs text-ink-muted mt-0.5 tabular-nums capitalize">
                      {selectedPatient.mrn} · {calculateAge(selectedPatient.dob)} yrs ·{' '}
                      {selectedPatient.gender} · Blood {selectedPatient.blood_group}
                    </p>
                    <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                      Mobile: {selectedPatient.phone}
                    </p>
                  </div>
                </div>

                {isAlreadyCheckedIn && (
                  <div className="text-right">
                    <p className="text-[11px] uppercase tracking-wider text-ink-muted font-medium">
                      Queue Token
                    </p>
                    <p className="text-xl font-semibold text-navy-900 tabular-nums mt-0.5">
                      {selectedApt.token_number}
                    </p>
                  </div>
                )}
              </div>

              {selectedPatient.allergies && selectedPatient.allergies !== 'None known' && (
                <div className="flex items-center gap-2 rounded-lg border border-warning-border bg-warning-soft px-3.5 py-2.5 text-xs text-warning">
                  <AlertTriangle className="h-4 w-4 shrink-0" />
                  <span>
                    <strong>Allergy Alert:</strong> {selectedPatient.allergies}
                  </span>
                </div>
              )}

              {/* Appointment Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-line bg-[#F9FAFB] p-4 text-sm">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                    Appointment ID
                  </p>
                  <p className="mt-1 font-medium text-ink tabular-nums">
                    {selectedApt.appointment_code || selectedApt.token_number}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                    Scheduled Date &amp; Time
                  </p>
                  <p className="mt-1 font-medium text-ink tabular-nums">
                    {formatDate(selectedApt.appointment_date)} · {formatTime(selectedApt.time_slot)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                    Assigned Doctor
                  </p>
                  <p className="mt-1 font-medium text-ink flex items-center gap-1.5">
                    <Stethoscope className="h-3.5 w-3.5 text-teal-600" />
                    {selectedDoctor?.full_name || '—'} (Room {selectedDoctor?.room_number})
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                    Department
                  </p>
                  <p className="mt-1 font-medium text-ink">
                    {selectedDoctor?.department || '—'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
                    Visit Reason
                  </p>
                  <p className="mt-1 text-ink">{selectedApt.reason}</p>
                </div>
              </div>

              {/* Eligibility Banner */}
              {banner && (
                <div className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-xs leading-relaxed ${banner.tone}`}>
                  <BannerIcon className="h-4 w-4 shrink-0 mt-0.5" />
                  <p>{banner.text}</p>
                </div>
              )}

              {/* Primary Check-in Action */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-line">
                {isAlreadyCheckedIn && (
                  <Button
                    variant="outline"
                    iconRight={ArrowRight}
                    onClick={() => navigate('/reception/queue')}
                  >
                    View in Queue
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="lg"
                  icon={ClipboardCheck}
                  disabled={!canCheckIn}
                  onClick={handleCheckIn}
                >
                  {isAlreadyCheckedIn ? 'Already Checked In' : 'Check-in & Issue Token'}
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
