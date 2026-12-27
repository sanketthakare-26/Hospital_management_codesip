import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, FileText, ClipboardList } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Select } from '../../components/forms/Select';
import { Input } from '../../components/forms/Input';
import { Textarea } from '../../components/forms/Textarea';
import { DataTable } from '../../components/tables/DataTable';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, getFullName } from '../../utils/formatters';

export function DiagnosisPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    patients,
    appointments,
    consultations,
    patientMap,
    saveConsultation,
  } = useAppData();

  const doctorId = user?.doctor_id || 'doc_1';

  const myEncounters = useMemo(() => {
    return appointments.filter(
      (a) =>
        a.doctor_id === doctorId &&
        a.status !== 'cancelled' &&
        a.status !== 'declined'
    );
  }, [appointments, doctorId]);

  const [appointmentId, setAppointmentId] = useState(myEncounters[0]?.id || '');
  const [diagnosis, setDiagnosis] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');
  const [treatmentPlan, setTreatmentPlan] = useState('');
  const [observations, setObservations] = useState('');

  const selectedApt = myEncounters.find((a) => a.id === appointmentId) || null;
  const selectedPatient = selectedApt
    ? patientMap[selectedApt.patient_id]
    : patients[0] || null;

  useEffect(() => {
    if (!appointmentId) return;
    const existing = consultations.find((c) => c.appointment_id === appointmentId);
    setDiagnosis(existing?.diagnosis || '');
    setClinicalNotes(existing?.clinical_notes || '');
    setTreatmentPlan(existing?.treatment_plan || '');
    setObservations(existing?.symptoms || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appointmentId]);

  const myDiagnoses = useMemo(() => {
    return consultations
      .filter((c) => c.doctor_id === doctorId && c.diagnosis)
      .sort((a, b) => b.consultation_date.localeCompare(a.consultation_date));
  }, [consultations, doctorId]);

  const handleSave = (goToRx = false) => {
    if (!selectedPatient) {
      showToast('Select an encounter first.', 'error');
      return;
    }
    if (!diagnosis.trim()) {
      showToast('Diagnosis field is required.', 'error');
      return;
    }
    const res = saveConsultation({
      appointment_id: selectedApt?.id || null,
      patient_id: selectedPatient.id,
      doctor_id: doctorId,
      vitals: {},
      chief_complaint: selectedApt?.reason || '',
      symptoms: observations,
      diagnosis: diagnosis.trim(),
      clinical_notes: clinicalNotes,
      treatment_plan: treatmentPlan,
      status: 'completed',
    });
    showToast('Diagnosis saved to encounter record.', 'success');
    if (goToRx && res?.consultation) {
      navigate(
        `/doctor/prescriptions?tab=builder&patient=${selectedPatient.id}&consultation=${res.consultation.id}`
      );
    }
  };

  const columns = [
    {
      key: 'date',
      label: 'Date',
      sortable: true,
      sortValue: (c) => c.consultation_date,
      render: (c) => (
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap">
          {formatDate(c.consultation_date)}
        </span>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (c) => (
        <div>
          <p className="text-sm font-medium text-ink">{getFullName(patientMap[c.patient_id])}</p>
          <p className="text-[11px] text-ink-muted tabular-nums">
            {patientMap[c.patient_id]?.mrn}
          </p>
        </div>
      ),
    },
    {
      key: 'diagnosis',
      label: 'Diagnosis',
      render: (c) => <span className="text-sm font-medium text-ink">{c.diagnosis}</span>,
    },
    {
      key: 'treatment_plan',
      label: 'Treatment Plan',
      render: (c) => (
        <p className="text-xs text-ink-muted max-w-xs truncate">
          {c.treatment_plan || c.clinical_notes || '—'}
        </p>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (c) => <StatusBadge status={c.status || 'completed'} />,
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (c) => (
        <Button
          size="xs"
          variant="softTeal"
          icon={FileText}
          onClick={() =>
            navigate(
              `/doctor/prescriptions?tab=builder&patient=${c.patient_id}&consultation=${c.id}`
            )
          }
        >
          Write Rx
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Diagnosis"
        subtitle="Record clinical diagnoses, physician notes, treatment plans, and observations."
        breadcrumbs={[
          { label: 'Doctor Portal', to: '/doctor/dashboard' },
          { label: 'Diagnosis' },
        ]}
      />

      <Card className="mb-5">
        <CardHeader
          title="Document Encounter Diagnosis"
          subtitle="Link diagnosis directly to an assigned patient encounter"
        />
        <div className="space-y-4">
          <Select
            label="Patient Encounter"
            value={appointmentId}
            onChange={(e) => setAppointmentId(e.target.value)}
            options={myEncounters.map((a) => ({
              value: a.id,
              label: `${a.token_number} — ${getFullName(patientMap[a.patient_id])} (${formatDate(a.appointment_date, 'short')})`,
            }))}
          />

          <Input
            label="Diagnosis"
            required
            placeholder="Enter primary clinical diagnosis"
            value={diagnosis}
            onChange={(e) => setDiagnosis(e.target.value)}
          />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Textarea
              label="Clinical Notes"
              rows={3}
              placeholder="Assessment summary and clinical reasoning..."
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
            />
            <Textarea
              label="Treatment Plan"
              rows={3}
              placeholder="Planned interventions, therapies, or follow-up steps..."
              value={treatmentPlan}
              onChange={(e) => setTreatmentPlan(e.target.value)}
            />
          </div>

          <Textarea
            label="Additional Observations"
            rows={2}
            placeholder="Relevant examination remarks or patient context..."
            value={observations}
            onChange={(e) => setObservations(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-line">
            <Button variant="primary" icon={Save} onClick={() => handleSave(false)}>
              Save Diagnosis
            </Button>
            <Button variant="secondary" icon={FileText} onClick={() => handleSave(true)}>
              Save &amp; Create Prescription
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Recorded Diagnoses"
          subtitle="History of diagnoses documented by you"
        />
        <DataTable
          columns={columns}
          data={myDiagnoses}
          emptyIcon={ClipboardList}
          emptyTitle="No diagnoses recorded yet"
          emptyDescription="Save a diagnosis above to begin building your clinical record log."
        />
      </Card>
    </div>
  );
}
