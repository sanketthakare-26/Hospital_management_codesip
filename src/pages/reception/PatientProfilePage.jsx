import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarPlus,
  Edit3,
  Power,
  Phone,
  MapPin,
  CalendarClock,
  Activity,
  FileText,
  Printer,
  Pill,
  ReceiptText,
  User,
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
import { Input } from '../../components/forms/Input';
import { Select } from '../../components/forms/Select';
import { DataTable } from '../../components/tables/DataTable';
import { patientService, prescriptionService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { GENDERS } from '../../utils/constants';
import { capitalize, formatCurrency, formatDate, formatTime } from '../../utils/formatters';

function InfoRow({ label, value }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-muted">
        {label}
      </p>
      <p className="mt-1 text-sm text-ink">{value || '—'}</p>
    </div>
  );
}

export function PatientProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [patient, setPatient] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [consultations, setConsultations] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [tab, setTab] = useState('overview');
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editError, setEditError] = useState('');
  const [saving, setSaving] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [previewRx, setPreviewRx] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [pat, aptRes, conRes, rxRes, invRes] = await Promise.all([
        patientService.getById(id),
        patientService.getAppointments(id),
        patientService.getConsultations(id, { page: 1, page_size: 50 }),
        prescriptionService.list({ patient_id: id, page: 1, page_size: 50 }),
        patientService.getInvoices(id, { page: 1, page_size: 50 }),
      ]);
      setPatient(pat);
      setAppointments(aptRes.items || []);
      setConsultations(conRes.items || []);
      setPrescriptions(rxRes.items || []);
      setInvoices(invRes.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load patient profile.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openEdit = () => {
    setEditError('');
    setEditForm({
      full_name: patient.full_name || '',
      mobile_number: patient.mobile_number || '',
      date_of_birth: patient.date_of_birth || '',
      gender: patient.gender || 'male',
      address: patient.address || '',
      emergency_contact: patient.emergency_contact || '',
    });
    setEditOpen(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!editForm.full_name?.trim() || !editForm.mobile_number?.trim()) {
      setEditError('Full name and mobile number are required.');
      return;
    }
    setSaving(true);
    setEditError('');
    try {
      await patientService.update(patient.id, {
        full_name: editForm.full_name.trim(),
        mobile_number: editForm.mobile_number.trim(),
        date_of_birth: editForm.date_of_birth || null,
        gender: editForm.gender || null,
        address: editForm.address.trim() || null,
        emergency_contact: editForm.emergency_contact.trim() || null,
      });
      setEditOpen(false);
      showToast('Patient profile updated.', 'success');
      await loadAll();
    } catch (err) {
      setEditError(err.message || 'Unable to update patient.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    setToggling(true);
    try {
      const updated = await patientService.setStatus(patient.id, !patient.is_active);
      setPatient((p) => ({ ...p, is_active: updated.is_active }));
      showToast(
        `${updated.full_name} is now ${updated.is_active ? 'Active' : 'Inactive'}.`,
        'info'
      );
    } catch (err) {
      showToast(err.message || 'Unable to update status.', 'error');
    } finally {
      setToggling(false);
    }
  };

  const handlePreviewRx = async (rxItem) => {
    try {
      const full = await prescriptionService.getById(rxItem.id);
      setPreviewRx(full);
    } catch (err) {
      showToast(err.message || 'Unable to load prescription details.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="py-16">
        <LoadingIndicator label="Loading patient profile..." />
      </div>
    );
  }

  if (error || !patient) {
    return (
      <div>
        <PageHeader
          title="Patient Not Found"
          subtitle={error || 'This patient record could not be located.'}
          breadcrumbs={[
            { label: 'Reception', to: '/reception/dashboard' },
            { label: 'Patient List', to: '/reception/patients' },
            { label: 'Not Found' },
          ]}
        />
        <Card>
          <EmptyState
            icon={User}
            title="Unable to locate patient record"
            description={error || 'Return to the patient list to browse available profiles.'}
            action={
              <Button
                variant="primary"
                icon={ArrowLeft}
                onClick={() => navigate('/reception/patients')}
              >
                Back to Patient List
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const tabs = [
    { value: 'overview', label: 'Overview' },
    { value: 'appointments', label: 'Appointment History', count: appointments.length },
    { value: 'medical', label: 'Medical History', count: consultations.length },
    { value: 'prescriptions', label: 'Prescriptions', count: prescriptions.length },
    { value: 'billing', label: 'Billing History', count: invoices.length },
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
      key: 'doctor_name',
      label: 'Doctor',
      render: (a) => (
        <div>
          <p className="text-sm font-medium text-ink">{a.doctor_name}</p>
          <p className="text-xs text-ink-muted">{a.doctor_department}</p>
        </div>
      ),
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (a) => <span className="text-xs text-ink-muted">{a.reason || '—'}</span>,
    },
    {
      key: 'consultation_fee',
      label: 'Fee',
      align: 'right',
      render: (a) => (
        <span className="text-xs font-medium text-ink tabular-nums">
          {formatCurrency(a.consultation_fee, 'INR')}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (a) => <StatusBadge status={a.status} />,
    },
  ];

  const invColumns = [
    {
      key: 'invoice_number',
      label: 'Invoice #',
      render: (inv) => (
        <span className="text-sm font-medium text-ink tabular-nums">{inv.invoice_number}</span>
      ),
    },
    {
      key: 'appointment_code',
      label: 'Appointment',
      render: (inv) => (
        <span className="text-xs text-ink-muted tabular-nums">
          {inv.appointment_code} · {formatDate(inv.appointment_date)}
        </span>
      ),
    },
    {
      key: 'total_amount',
      label: 'Total',
      align: 'right',
      render: (inv) => (
        <span className="text-xs font-medium text-ink tabular-nums">
          {formatCurrency(inv.total_amount, 'INR')}
        </span>
      ),
    },
    {
      key: 'paid_amount',
      label: 'Paid',
      align: 'right',
      render: (inv) => (
        <span className="text-xs text-success tabular-nums">
          {formatCurrency(inv.paid_amount, 'INR')}
        </span>
      ),
    },
    {
      key: 'outstanding_balance',
      label: 'Outstanding',
      align: 'right',
      render: (inv) => (
        <span className="text-xs text-ink tabular-nums">
          {formatCurrency(inv.outstanding_balance, 'INR')}
        </span>
      ),
    },
    {
      key: 'payment_status',
      label: 'Status',
      render: (inv) => <StatusBadge status={inv.payment_status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title={patient.full_name}
        subtitle={`Patient ID: ${patient.patient_code} · Registered ${formatDate(patient.created_at)}`}
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Patient List', to: '/reception/patients' },
          { label: patient.patient_code },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate('/reception/patients')}
            >
              Patient List
            </Button>
            <Button variant="outline" size="sm" icon={Edit3} onClick={openEdit}>
              Edit
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={CalendarPlus}
              onClick={() => navigate(`/reception/appointments?patient=${patient.id}`)}
            >
              Book Appointment
            </Button>
            <Button
              variant={patient.is_active ? 'dangerOutline' : 'softTeal'}
              size="sm"
              icon={Power}
              loading={toggling}
              disabled={toggling}
              onClick={handleToggleStatus}
            >
              {patient.is_active ? 'Deactivate' : 'Activate'}
            </Button>
          </>
        }
      />

      {/* Profile Header Summary Strip */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <Avatar name={patient.full_name} size="xl" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-medium text-ink">{patient.full_name}</h2>
                <StatusBadge status={patient.is_active ? 'active' : 'inactive'} />
              </div>
              <p className="text-xs text-ink-muted mt-1 capitalize tabular-nums">
                {patient.age != null ? `${patient.age} years` : '—'} ·{' '}
                {capitalize(patient.gender || '—')}
                {patient.date_of_birth ? ` · DOB ${formatDate(patient.date_of_birth)}` : ''}
              </p>
              <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-ink-muted">
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Phone className="h-3.5 w-3.5 text-teal-600" />
                  {patient.mobile_number}
                </span>
                {patient.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-teal-600" />
                    {patient.address}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="mb-4">
        <Tabs tabs={tabs} activeTab={tab} onChange={setTab} />
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card>
            <CardHeader title="Patient Information" subtitle="Identity & demographics" />
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label="Patient Code" value={patient.patient_code} />
              <InfoRow label="Full Name" value={patient.full_name} />
              <InfoRow
                label="Date of Birth"
                value={patient.date_of_birth ? formatDate(patient.date_of_birth) : '—'}
              />
              <InfoRow
                label="Age"
                value={patient.age != null ? `${patient.age} years` : '—'}
              />
              <InfoRow label="Gender" value={capitalize(patient.gender || '—')} />
              <InfoRow label="Status" value={patient.is_active ? 'Active' : 'Inactive'} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Contact & Emergency" subtitle="Communication details" />
            <div className="grid grid-cols-2 gap-4">
              <InfoRow label="Mobile Number" value={patient.mobile_number} />
              <InfoRow label="Emergency Contact" value={patient.emergency_contact} />
              <div className="col-span-2">
                <InfoRow label="Address" value={patient.address} />
              </div>
              <InfoRow label="Registered" value={formatDate(patient.created_at)} />
              <InfoRow label="Last Updated" value={formatDate(patient.updated_at)} />
            </div>
          </Card>
        </div>
      )}

      {tab === 'appointments' && (
        <Card>
          <CardHeader
            title="Appointment History"
            subtitle="All past and upcoming visits"
            action={
              <Button
                size="xs"
                variant="secondary"
                icon={CalendarPlus}
                onClick={() => navigate(`/reception/appointments?patient=${patient.id}`)}
              >
                New Booking
              </Button>
            }
          />
          <DataTable
            columns={aptColumns}
            data={appointments}
            emptyIcon={CalendarClock}
            emptyTitle="No appointments recorded"
            emptyDescription="Book an appointment to start building this patient's visit history."
          />
        </Card>
      )}

      {tab === 'medical' && (
        <Card>
          <CardHeader
            title="Consultation Records"
            subtitle="Read-only clinical records entered by doctors"
          />
          {consultations.length === 0 ? (
            <EmptyState
              icon={Activity}
              title="No consultation records yet"
              description="Doctor clinical notes will appear here after a consultation."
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
                        {con.doctor?.full_name} · {con.appointment?.appointment_code} ·{' '}
                        {formatDate(con.appointment?.appointment_date || con.created_at)}
                      </p>
                    </div>
                  </div>
                  {con.clinical_notes && (
                    <p className="text-xs text-ink-muted leading-relaxed">{con.clinical_notes}</p>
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
          <CardHeader
            title="Prescription History"
            subtitle="Medications prescribed across prior consultations"
          />
          {prescriptions.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No prescriptions issued"
              description="Digital prescriptions issued by doctors will appear here."
            />
          ) : (
            <div className="space-y-3">
              {prescriptions.map((rx) => (
                <div
                  key={rx.id}
                  className="rounded-lg border border-line bg-surface p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-sm font-medium text-ink tabular-nums">
                      Prescription #{rx.id}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {rx.doctor?.full_name} · Issued {formatDate(rx.prescription_date)} ·{' '}
                      {rx.medicine_count} medicine{rx.medicine_count === 1 ? '' : 's'}
                    </p>
                  </div>
                  <Button
                    size="xs"
                    variant="outline"
                    icon={Printer}
                    onClick={() => handlePreviewRx(rx)}
                  >
                    View / Print Rx
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {tab === 'billing' && (
        <Card>
          <CardHeader
            title="Billing History"
            subtitle="All invoices and balances for this patient"
            action={
              <Button
                size="xs"
                variant="secondary"
                icon={ReceiptText}
                onClick={() => navigate('/reception/billing')}
              >
                Open Billing
              </Button>
            }
          />
          <DataTable
            columns={invColumns}
            data={invoices}
            emptyIcon={ReceiptText}
            emptyTitle="No invoices generated"
            emptyDescription="Invoices created for this patient will appear here."
          />
        </Card>
      )}

      {/* Edit Modal */}
      <Modal
        open={editOpen}
        onClose={() => !saving && setEditOpen(false)}
        title="Edit Patient Profile"
        subtitle={`Patient ID: ${patient.patient_code}`}
        size="lg"
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setEditOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} disabled={saving} onClick={handleSaveEdit}>
              Save Changes
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {editError && (
            <div className="sm:col-span-2 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2 text-xs text-danger">
              {editError}
            </div>
          )}
          <Input
            label="Full Name"
            required
            value={editForm.full_name || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, full_name: e.target.value }))}
          />
          <Input
            label="Mobile Number"
            required
            value={editForm.mobile_number || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, mobile_number: e.target.value }))}
          />
          <Input
            label="Date of Birth"
            type="date"
            value={editForm.date_of_birth || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, date_of_birth: e.target.value }))}
          />
          <Select
            label="Gender"
            options={GENDERS}
            value={editForm.gender || 'male'}
            onChange={(e) => setEditForm((p) => ({ ...p, gender: e.target.value }))}
          />
          <Input
            label="Address"
            className="sm:col-span-2"
            value={editForm.address || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
          />
          <Input
            label="Emergency Contact"
            className="sm:col-span-2"
            value={editForm.emergency_contact || ''}
            onChange={(e) =>
              setEditForm((p) => ({ ...p, emergency_contact: e.target.value }))
            }
          />
        </form>
      </Modal>

      {/* Prescription Print Modal */}
      <Modal
        open={Boolean(previewRx)}
        onClose={() => setPreviewRx(null)}
        title={previewRx ? `Prescription #${previewRx.id}` : ''}
        size="md"
        footer={
          <Button variant="primary" icon={Printer} onClick={() => window.print()}>
            Print
          </Button>
        }
      >
        {previewRx && (
          <div className="print-area space-y-4 text-sm">
            <div className="border-b border-line pb-3">
              <p className="font-medium text-ink">
                {previewRx.patient?.full_name} ({previewRx.patient?.patient_code})
              </p>
              <p className="text-xs text-ink-muted">
                Prescribed by {previewRx.doctor?.full_name} ·{' '}
                {formatDate(previewRx.prescription_date)}
              </p>
            </div>
            <div className="divide-y divide-line border border-line rounded-lg">
              {(previewRx.medicines || []).map((m) => (
                <div key={m.id} className="p-3">
                  <p className="font-medium text-ink flex items-center gap-1.5">
                    <Pill className="h-3.5 w-3.5 text-teal-600" />
                    {m.medicine_name} {m.strength || ''} — {m.dosage}
                  </p>
                  <p className="text-xs text-ink-muted mt-0.5">
                    {[m.frequency, m.duration, m.quantity ? `Qty ${m.quantity}` : null, m.instructions]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                </div>
              ))}
            </div>
            {previewRx.notes && (
              <p className="text-xs text-ink-muted bg-[#F9FAFB] border border-line rounded-lg p-3">
                {previewRx.notes}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
