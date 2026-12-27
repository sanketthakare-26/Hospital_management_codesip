import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FileText,
  Plus,
  Trash2,
  Save,
  Printer,
  Eye,
  Edit3,
  Pill,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Tabs } from '../../components/common/Tabs';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { Input } from '../../components/forms/Input';
import { Textarea } from '../../components/forms/Textarea';
import { DataTable } from '../../components/tables/DataTable';
import { PrescriptionDocument } from './PrescriptionDocument';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, getFullName, getTodayISO } from '../../utils/formatters';

const EMPTY_MED = {
  name: '',
  strength: '',
  dosage: '',
  frequency: '',
  duration: '',
  quantity: '',
  instructions: '',
};

export function DoctorPrescriptionsPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    patients,
    consultations,
    prescriptions,
    patientMap,
    doctorMap,
    savePrescription,
  } = useAppData();

  const doctorId = user?.doctor_id || 'doc_1';
  const doctor = doctorMap[doctorId];

  const initialTab = searchParams.get('tab') === 'builder' ? 'builder' : 'history';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [search, setSearch] = useState('');

  // Builder state
  const [editingRxId, setEditingRxId] = useState(null);
  const [patientId, setPatientId] = useState(
    searchParams.get('patient') || patients[0]?.id || ''
  );
  const [consultationId, setConsultationId] = useState(
    searchParams.get('consultation') || ''
  );
  const [diagnosisText, setDiagnosisText] = useState('');
  const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
  const [generalInstructions, setGeneralInstructions] = useState('');
  const [followUpAdvice, setFollowUpAdvice] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');

  const myRx = useMemo(
    () => prescriptions.filter((r) => r.doctor_id === doctorId),
    [prescriptions, doctorId]
  );

  const filteredHistory = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myRx.filter((r) => {
      if (!q) return true;
      const pName = getFullName(patientMap[r.patient_id]).toLowerCase();
      const meds = r.medications.map((m) => (m.name || '').toLowerCase()).join(' ');
      return (
        r.rx_number.toLowerCase().includes(q) ||
        pName.includes(q) ||
        meds.includes(q)
      );
    });
  }, [myRx, search, patientMap]);

  const patientConsults = useMemo(
    () => consultations.filter((c) => c.patient_id === patientId),
    [consultations, patientId]
  );

  const selectedPatient = patientMap[patientId];
  const selectedConsult = consultations.find((c) => c.id === consultationId) || null;

  const startNewBuilder = () => {
    setEditingRxId(null);
    setConsultationId('');
    setDiagnosisText('');
    setMedications([{ ...EMPTY_MED }]);
    setGeneralInstructions('');
    setFollowUpAdvice('');
    setFollowUpDate('');
    setActiveTab('builder');
  };

  const handleEditDraft = (rx) => {
    setEditingRxId(rx.id);
    setPatientId(rx.patient_id);
    setConsultationId(rx.consultation_id || '');
    setDiagnosisText(rx.diagnosis || '');
    setMedications(
      rx.medications?.length
        ? rx.medications.map((m) => ({ ...EMPTY_MED, ...m }))
        : [{ ...EMPTY_MED }]
    );
    setGeneralInstructions(rx.general_instructions || '');
    setFollowUpAdvice(rx.follow_up_advice || '');
    setFollowUpDate(rx.follow_up_date || '');
    setActiveTab('builder');
  };

  const handleMedChange = (idx, field, val) => {
    setMedications((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m))
    );
  };

  const handleSaveRx = (status, openDetail = false) => {
    if (!patientId) {
      showToast('Select a patient for this prescription.', 'error');
      return;
    }
    const validMeds = medications.filter((m) => m.name?.trim());
    if (validMeds.length === 0) {
      showToast('Add at least one medicine entry.', 'error');
      return;
    }

    const saved = savePrescription({
      id: editingRxId || undefined,
      patient_id: patientId,
      doctor_id: doctorId,
      consultation_id: consultationId || null,
      diagnosis: diagnosisText.trim() || selectedConsult?.diagnosis || '',
      medications: validMeds,
      general_instructions: generalInstructions,
      follow_up_advice: followUpAdvice,
      follow_up_date: followUpDate,
      status,
    });

    showToast(
      status === 'draft'
        ? `Draft ${saved.rx_number} saved.`
        : `Prescription ${saved.rx_number} issued.`,
      'success'
    );

    if (openDetail) {
      navigate(`/doctor/prescriptions/${saved.id}`);
      return;
    }
    setEditingRxId(null);
    setActiveTab('history');
  };

  const columns = [
    {
      key: 'rx_number',
      label: 'Rx Number',
      sortable: true,
      render: (rx) => (
        <div>
          <p className="text-sm font-medium text-ink tabular-nums">{rx.rx_number}</p>
          <p className="text-[11px] text-ink-muted tabular-nums">
            {formatDate(rx.issued_at)}
          </p>
        </div>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      sortable: true,
      sortValue: (rx) => getFullName(patientMap[rx.patient_id]),
      render: (rx) => {
        const p = patientMap[rx.patient_id];
        return (
          <div>
            <p className="text-sm font-medium text-ink">{getFullName(p)}</p>
            <p className="text-[11px] text-ink-muted tabular-nums">{p?.mrn}</p>
          </div>
        );
      },
    },
    {
      key: 'medications',
      label: 'Medicines',
      render: (rx) => (
        <div className="flex flex-wrap gap-1.5">
          {rx.medications.slice(0, 3).map((m, idx) => (
            <span
              key={idx}
              className="inline-flex items-center gap-1 rounded-md border border-teal-100 bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-600"
            >
              <Pill className="h-3 w-3" />
              {m.name} {m.strength || m.dosage}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (rx) => <StatusBadge status={rx.status || 'issued'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (rx) => (
        <div className="inline-flex items-center gap-1">
          {rx.status === 'draft' && (
            <Button
              size="xs"
              variant="outline"
              icon={Edit3}
              onClick={() => handleEditDraft(rx)}
            >
              Edit Draft
            </Button>
          )}
          <Button
            size="xs"
            variant="ghost"
            icon={Eye}
            onClick={() => navigate(`/doctor/prescriptions/${rx.id}`)}
          >
            View / Print
          </Button>
        </div>
      ),
    },
  ];

  const tabs = [
    { value: 'history', label: 'Prescription History', count: myRx.length },
    { value: 'builder', label: editingRxId ? 'Edit Draft' : 'Prescription Builder' },
  ];

  return (
    <div>
      <PageHeader
        title="Digital Prescriptions"
        subtitle="Create structured prescriptions, manage drafts, and print formal Rx documents."
        breadcrumbs={[
          { label: 'Doctor Portal', to: '/doctor/dashboard' },
          { label: 'Prescriptions' },
        ]}
        actions={
          <Button variant="secondary" size="sm" icon={Plus} onClick={startNewBuilder}>
            New Prescription
          </Button>
        }
      />

      <div className="mb-4">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />
      </div>

      {/* History Tab */}
      {activeTab === 'history' && (
        <Card>
          <div className="mb-4 max-w-sm">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Search Rx number, patient, or medicine..."
            />
          </div>
          <DataTable
            columns={columns}
            data={filteredHistory}
            emptyIcon={FileText}
            emptyTitle="No prescriptions found"
            emptyDescription="Use the Prescription Builder to create and issue a digital prescription."
            emptyAction={
              <Button size="sm" variant="secondary" icon={Plus} onClick={startNewBuilder}>
                Create Prescription
              </Button>
            }
          />
        </Card>
      )}

      {/* Builder Tab with Live Printable Preview */}
      {activeTab === 'builder' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <Card className="xl:col-span-7 space-y-5">
            <CardHeader
              title={editingRxId ? 'Edit Prescription Draft' : 'Prescription Builder'}
              subtitle="Add one or more medicines and link to a patient encounter"
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Patient"
                required
                value={patientId}
                onChange={(e) => {
                  setPatientId(e.target.value);
                  setConsultationId('');
                }}
                options={patients.map((p) => ({
                  value: p.id,
                  label: `${getFullName(p)} (${p.mrn})`,
                }))}
              />
              <Select
                label="Link Consultation / Encounter"
                placeholder="Optional encounter link"
                value={consultationId}
                onChange={(e) => {
                  const id = e.target.value;
                  setConsultationId(id);
                  const con = consultations.find((c) => c.id === id);
                  if (con?.diagnosis) setDiagnosisText(con.diagnosis);
                }}
                options={patientConsults.map((c) => ({
                  value: c.id,
                  label: `${formatDate(c.consultation_date, 'short')} — ${c.diagnosis || c.chief_complaint}`,
                }))}
              />
            </div>

            <Input
              label="Diagnosis"
              placeholder="Documented diagnosis for this prescription"
              value={diagnosisText}
              onChange={(e) => setDiagnosisText(e.target.value)}
            />

            {/* Dynamic Medicine Entries */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-ink">Medicines</label>
                <Button
                  size="xs"
                  variant="softTeal"
                  icon={Plus}
                  onClick={() => setMedications((prev) => [...prev, { ...EMPTY_MED }])}
                >
                  Add Medicine
                </Button>
              </div>

              {medications.map((med, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-line bg-[#F9FAFB] p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-ink">
                      Medicine #{idx + 1}
                    </span>
                    <button
                      type="button"
                      disabled={medications.length === 1}
                      onClick={() =>
                        setMedications((prev) => prev.filter((_, i) => i !== idx))
                      }
                      className="text-ink-muted hover:text-danger disabled:opacity-30"
                      aria-label="Remove medicine"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <Input
                      label="Medicine Name"
                      required
                      placeholder="Enter medicine name"
                      value={med.name}
                      onChange={(e) => handleMedChange(idx, 'name', e.target.value)}
                    />
                    <Input
                      label="Strength"
                      placeholder="e.g., 500 mg"
                      value={med.strength}
                      onChange={(e) => handleMedChange(idx, 'strength', e.target.value)}
                    />
                    <Input
                      label="Dosage"
                      placeholder="e.g., 1 tablet"
                      value={med.dosage}
                      onChange={(e) => handleMedChange(idx, 'dosage', e.target.value)}
                    />
                    <Input
                      label="Frequency"
                      placeholder="e.g., Twice daily"
                      value={med.frequency}
                      onChange={(e) => handleMedChange(idx, 'frequency', e.target.value)}
                    />
                    <Input
                      label="Duration"
                      placeholder="e.g., 7 days"
                      value={med.duration}
                      onChange={(e) => handleMedChange(idx, 'duration', e.target.value)}
                    />
                    <Input
                      label="Quantity"
                      placeholder="e.g., 14"
                      value={med.quantity}
                      onChange={(e) => handleMedChange(idx, 'quantity', e.target.value)}
                    />
                  </div>
                  <Input
                    label="Instructions"
                    placeholder="Specific administration instructions"
                    value={med.instructions}
                    onChange={(e) => handleMedChange(idx, 'instructions', e.target.value)}
                  />
                </div>
              ))}
            </div>

            <Textarea
              label="General Instructions"
              rows={2}
              placeholder="Patient instructions entered by the prescribing physician..."
              value={generalInstructions}
              onChange={(e) => setGeneralInstructions(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <Textarea
                label="Follow-up Advice"
                rows={2}
                placeholder="When to return for review..."
                className="sm:col-span-8"
                value={followUpAdvice}
                onChange={(e) => setFollowUpAdvice(e.target.value)}
              />
              <Input
                label="Follow-up Date"
                type="date"
                min={getTodayISO()}
                className="sm:col-span-4"
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-line">
              <Button variant="outline" icon={Save} onClick={() => handleSaveRx('draft', false)}>
                Save Draft
              </Button>
              <Button variant="primary" icon={FileText} onClick={() => handleSaveRx('issued', false)}>
                Save Prescription
              </Button>
              <Button variant="secondary" icon={Printer} onClick={() => handleSaveRx('issued', true)}>
                Save &amp; Print
              </Button>
            </div>
          </Card>

          {/* Right: Live Printable Preview */}
          <div className="xl:col-span-5">
            <p className="text-xs font-medium uppercase tracking-wider text-ink-muted mb-2">
              Live Preview
            </p>
            <PrescriptionDocument
              prescription={{
                rx_number: editingRxId
                  ? myRx.find((r) => r.id === editingRxId)?.rx_number
                  : `RX-${new Date().getFullYear()}-${String(401 + prescriptions.length).padStart(4, '0')}`,
                issued_at: new Date().toISOString(),
                status: 'draft',
                medications: medications.filter((m) => m.name.trim()),
                general_instructions: generalInstructions,
              }}
              patient={selectedPatient}
              doctor={doctor}
              diagnosis={diagnosisText || selectedConsult?.diagnosis}
              followUpAdvice={followUpAdvice}
              followUpDate={followUpDate}
            />
          </div>
        </div>
      )}
    </div>
  );
}
