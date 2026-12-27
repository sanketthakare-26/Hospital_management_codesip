import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  Stethoscope,
  FileText,
  Activity,
  Printer,
  ShieldAlert,
  CalendarClock,
  Pill,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Tabs } from '../../components/common/Tabs';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { DataTable } from '../../components/tables/DataTable';
import { PrescriptionDocument } from './PrescriptionDocument';
import { patientService, prescriptionService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { capitalize, formatDate, formatTime } from '../../utils/formatters';

function DetailField({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </p>
      <p className="mt-1 text-sm text-ink">{value || '—'}</p>
    </div>
  );
}

export function PatientMedicalHistoryPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [patient, setPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [tab, setTab] = useState('overview');
  const [previewRx, setPreviewRx] = useState(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pat, aptRes, conRes, rxRes] = await Promise.all([
        patientService.getById(id),
        patientService.getAppointments(id),
        patientService.getConsultations(id, { page: 1, page_size: 50 }),
        prescriptionService.list({ patient_id: id, page: 1, page_size: 50 }),
      ]);
      setPatient(pat);
      setAppointments(aptRes.items || []);
      setConsultations(conRes.items || []);
      setPrescriptions(rxRes.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load medical history.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleOpenRx = async (rxItem) => {
    try {
      const full = await prescriptionService.getById(rxItem.id);
      setPreviewRx(full);
    } catch (err) {
      showToast(err.message || 'Unable to load prescription.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="py-16">
        <LoadingIndicator label="Loading patient medical history..." />
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div>
        <PageHeader
          title="Medical Record Unavailable"
          subtitle={error || 'You do not have access to this patient record.'}
          breadcrumbs={[
            { label: 'Doctor', to: '/doctor/dashboard' },
            { label: 'Patient History', to: '/doctor/patients' },
            { label: 'Restricted' },
          ]}
        />
        <Card>
          <EmptyState
            icon={ShieldAlert}
            title="Unable to view medical record"
            description="Only patients assigned to your appointments can be viewed."
            action={
              <Button
                variant="primary"
                icon={ArrowLeft}
                onClick={() => navigate('/doctor/patients')}
              >
                Back to Patient History
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const activeAppointment =
    appointments.find((a) => a.status === APPOINTMENT_STATUS.ONGOING) || null;

  const tabs = [
    { value: 'overview', label: 'Overview' },
    { value: 'appointments', label: 'Appointments', count: appointments.length },
    { value: 'consultations', label: 'Consultations', count: consultations.length },
    { value: 'prescriptions', label: 'Prescriptions', count: prescriptions.length },
  ];

  const aptColumns = [
    {
      key: 'appointment_code',
      label: 'Code',
      render: (a) => (
        <span className="rounded-md border border-line bg-[#F4F7FA] px-2 py-0.5 text-xs font-medium text-ink tabular-nums">
          {a.appointment_code}
        </span>
      ),
    },
    {
      key: 'appointment_date',
      label: 'Date & Time',
      render: (a) => (
        <span className="text-xs text-ink tabular-nums whitespace-nowrap">
          {formatDate(a.appointment_date)} · {formatTime(a.appointment_time)}
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (a) => <span className="text-xs text-ink-muted">{a.reason || '—'}</span>,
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
      render: (a) => (
        <Button
          size="xs"
          variant={a.status === APPOINTMENT_STATUS.ONGOING ? 'secondary' : 'outline'}
          onClick={() => navigate(`/doctor/consultation/${a.id}`)}
        >
          Open
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title={patient.full_name}
        subtitle={`Patient ID: ${patient.patient_code} · Assigned to your care`}
        breadcrumbs={[
          { label: 'Doctor', to: '/doctor/dashboard' },
          { label: 'Patient History', to: '/doctor/patients' },
          { label: patient.patient_code },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate('/doctor/patients')}
            >
              Back
            </Button>
            {activeAppointment && (
              <Button
                variant="secondary"
                size="sm"
                icon={Stethoscope}
                onClick={() => navigate(`/doctor/consultation/${activeAppointment.id}`)}
              >
                Open Consultation
              </Button>
            )}
          </>
        }
      />

      {/* Header Strip */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar name={patient.full_name} size="xl" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-medium text-ink">{patient.full_name}</h2>
              <StatusBadge status={patient.is_active ? 'active' : 'inactive'} />
            </div>
            <p className="text-xs text-ink-muted mt-1 capitalize tabular-nums">
              {patient.age != null ? `${patient.age} years` : '—'} ·{' '}
              {capitalize(patient.gender || '—')}
            </p>
            <p className="text-xs text-ink-muted mt-1 inline-flex items-center gap-1.5 tabular-nums">
              <Phone className="h-3.5 w-3.5 text-teal-600" />
              {patient.mobile_number}
            </p>
          </div>
        </div>
      </Card>

      <div className="mb-4">
        <Tabs tabs={tabs} activeTab={tab} onChange={setTab} />
      </div>

      {tab === 'overview' && (
        <Card>
          <CardHeader title="Patient Overview" subtitle="Demographics and visit summary" />
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <DetailField label="Patient ID" value={patient.patient_code} />
            <DetailField label="Full Name" value={patient.full_name} />
            <DetailField label="Age" value={patient.age != null ? `${patient.age} yrs` : '—'} />
            <DetailField label="Gender" value={capitalize(patient.gender || '—')} />
            <DetailField label="Mobile" value={patient.mobile_number} />
            <DetailField label="Emergency Contact" value={patient.emergency_contact} />
            <div className="col-span-2 sm:col-span-3">
              <DetailField label="Address" value={patient.address} />
            </div>
          </div>
        </Card>
      )}

      {tab === 'appointments' && (
        <Card>
          <CardHeader title="Your Appointments" subtitle="Visits assigned to your account" />
          <DataTable
            columns={aptColumns}
            data={appointments}
            emptyIcon={CalendarClock}
            emptyTitle="No appointments recorded"
            emptyDescription="Assigned visits will appear here."
          />
        </Card>
      )}

      {tab === 'consultations' && (
        <Card>
          <CardHeader
            title="Consultation History"
            subtitle="Your clinical assessments, diagnoses, and vitals"
          />
          {consultations.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No consultations recorded yet"
              description="Open an assigned appointment to begin a consultation."
            />
          ) : (
            <div className="space-y-3">
              {consultations.map((con) => (
                <div
                  key={con.id}
                  className="rounded-lg border border-line bg-[#F9FAFB] p-4 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {con.diagnosis || con.chief_complaint}
                      </p>
                      <p className="text-xs text-ink-muted">
                        {con.appointment?.appointment_code} ·{' '}
                        {formatDate(con.appointment?.appointment_date || con.created_at)}
                      </p>
                    </div>
                    <Button
                      size="xs"
                      variant="outline"
                      onClick={() => navigate(`/doctor/consultation/${con.appointment_id}`)}
                    >
                      Open
                    </Button>
                  </div>
                  {con.clinical_notes && (
                    <p className="text-xs text-ink-muted leading-relaxed">{con.clinical_notes}</p>
                  )}
                  {con.advice && (
                    <p className="text-xs text-ink">
                      <span className="font-medium">Advice:</span> {con.advice}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1 text-[11px] tabular-nums">
                    {con.blood_pressure && (
                      <span className="rounded border border-line bg-surface px-2 py-0.5 text-ink">
                        BP: {con.blood_pressure}
                      </span>
                    )}
                    {con.pulse != null && (
                      <span className="rounded border border-line bg-surface px-2 py-0.5 text-ink">
                        Pulse: {con.pulse} bpm
                      </span>
                    )}
                    {con.temperature != null && (
                      <span className="rounded border border-line bg-surface px-2 py-0.5 text-ink">
                        Temp: {con.temperature}
                      </span>
                    )}
                    {con.weight != null && (
                      <span className="rounded border border-line bg-surface px-2 py-0.5 text-ink">
                        Weight: {con.weight} kg
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'prescriptions' && (
        <Card>
          <CardHeader title="Prescriptions" subtitle="Digital prescriptions you issued" />
          {prescriptions.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No prescriptions issued"
              description="Prescriptions created during consultation will appear here."
            />
          ) : (
            <div className="space-y-3">
              {prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="rounded-lg border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-ink tabular-nums flex items-center gap-1.5">
                      <Pill className="h-3.5 w-3.5 text-teal-600" />
                      RX-{rx.id}
                    </p>
                    <p className="text-xs text-ink-muted">
                      Issued {formatDate(rx.prescription_date)} · {rx.medicine_count} medicine
                      {rx.medicine_count === 1 ? '' : 's'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="xs"
                      variant="outline"
                      icon={Printer}
                      onClick={() => handleOpenRx(rx)}
                    >
                      Preview / Print
                    </Button>
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => navigate(`/doctor/prescriptions/${rx.id}`)}
                    >
                      Full Page
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      <Modal
        open={Boolean(previewRx)}
        onClose={() => setPreviewRx(null)}
        title={previewRx ? `Prescription RX-${previewRx.id}` : ''}
        size="lg"
        footer={
          <Button variant="primary" icon={Printer} onClick={() => window.print()}>
            Print
          </Button>
        }
      >
        {previewRx && (
          <PrescriptionDocument
            prescription={previewRx}
            patient={patient}
            doctor={previewRx.doctor}
          />
        )}
      </Modal>
    </div>
  );
}
