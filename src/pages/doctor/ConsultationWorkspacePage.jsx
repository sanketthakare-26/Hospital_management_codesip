import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Printer,
  CheckCircle2,
  Plus,
  Trash2,
  Lock,
  History,
  Pill,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { Input } from '../../components/forms/Input';
import { Textarea } from '../../components/forms/Textarea';
import { PrescriptionDocument } from './PrescriptionDocument';
import {
  appointmentService,
  consultationService,
  patientService,
  prescriptionService,
} from '../../services';
import { useToast } from '../../context/ToastContext';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { capitalize, formatDate, formatTime } from '../../utils/formatters';

const EMPTY_MED = {
  id: null,
  medicine_name: '',
  strength: '',
  dosage: '',
  frequency: '',
  duration: '',
  quantity: '',
  instructions: '',
};

function VitalField({ label, unit, value, onChange, disabled, placeholder }) {
  return (
    <div>
      <label className="block text-xs font-medium text-ink mb-1">{label}</label>
      <div className="relative">
        <input
          type="text"
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-lg border border-line bg-surface pl-3 pr-12 py-2 text-sm text-ink tabular-nums disabled:bg-[#F4F7FA] disabled:text-ink-muted focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
        />
        <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-ink-muted pointer-events-none">
          {unit}
        </span>
      </div>
    </div>
  );
}

export function ConsultationWorkspacePage() {
  const { appointmentId } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [appointment, setAppointment] = useState(null);
  const [patient, setPatient] = useState(null);
  const [consultationId, setConsultationId] = useState(null);
  const [prescriptionId, setPrescriptionId] = useState(null);
  const [prescriptionDate, setPrescriptionDate] = useState(null);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');

  // Clinical form state (exact backend fields)
  const [complaint, setComplaint] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [notes, setNotes] = useState('');
  const [advice, setAdvice] = useState('');
  const [vitals, setVitals] = useState({
    blood_pressure: '',
    pulse: '',
    temperature: '',
    weight: '',
  });
  const [medications, setMedications] = useState([{ ...EMPTY_MED }]);
  const [rxNotes, setRxNotes] = useState('');
  const [printOpen, setPrintOpen] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const appt = await appointmentService.getById(appointmentId);
      setAppointment(appt);

      const [pat, conRes] = await Promise.all([
        patientService.getById(appt.patient_id),
        consultationService.list({ appointment_id: appt.id, page: 1, page_size: 1 }),
      ]);
      setPatient(pat);

      const existingCon = conRes.items?.[0] || null;
      if (existingCon) {
        setConsultationId(existingCon.id);
        setComplaint(existingCon.chief_complaint || appt.reason || '');
        setDiagnosis(existingCon.diagnosis || '');
        setNotes(existingCon.clinical_notes || '');
        setAdvice(existingCon.advice || '');
        setVitals({
          blood_pressure: existingCon.blood_pressure || '',
          pulse: existingCon.pulse != null ? String(existingCon.pulse) : '',
          temperature: existingCon.temperature != null ? String(existingCon.temperature) : '',
          weight: existingCon.weight != null ? String(existingCon.weight) : '',
        });

        const rxList = await prescriptionService.list({
          consultation_id: existingCon.id,
          page: 1,
          page_size: 1,
        });
        const existingRxSummary = rxList.items?.[0] || null;
        if (existingRxSummary) {
          const fullRx = await prescriptionService.getById(existingRxSummary.id);
          setPrescriptionId(fullRx.id);
          setPrescriptionDate(fullRx.prescription_date);
          setRxNotes(fullRx.notes || '');
          setMedications(
            fullRx.medicines?.length
              ? fullRx.medicines.map((m) => ({
                  id: m.id,
                  medicine_name: m.medicine_name || '',
                  strength: m.strength || '',
                  dosage: m.dosage || '',
                  frequency: m.frequency || '',
                  duration: m.duration || '',
                  quantity: m.quantity != null ? String(m.quantity) : '',
                  instructions: m.instructions || '',
                }))
              : [{ ...EMPTY_MED }]
          );
        } else {
          setPrescriptionId(null);
          setPrescriptionDate(null);
          setRxNotes('');
          setMedications([{ ...EMPTY_MED }]);
        }
      } else {
        setConsultationId(null);
        setPrescriptionId(null);
        setPrescriptionDate(null);
        setComplaint(appt.reason || '');
        setDiagnosis('');
        setNotes('');
        setAdvice('');
        setVitals({ blood_pressure: '', pulse: '', temperature: '', weight: '' });
        setRxNotes('');
        setMedications([{ ...EMPTY_MED }]);
      }
    } catch (err) {
      setError(err.message || 'Unable to load consultation workspace.');
    } finally {
      setLoading(false);
    }
  }, [appointmentId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const isCompleted = appointment?.status === APPOINTMENT_STATUS.COMPLETED;

  const handleMedChange = (idx, field, val) => {
    setMedications((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m))
    );
  };

  const buildValidMedicinesPayload = () => {
    return medications
      .filter((m) => m.medicine_name.trim())
      .map((m) => ({
        ...(m.id ? { id: m.id } : {}),
        medicine_name: m.medicine_name.trim(),
        strength: m.strength.trim() || null,
        dosage: m.dosage.trim() || 'As directed',
        frequency: m.frequency.trim() || null,
        duration: m.duration.trim() || null,
        quantity: m.quantity !== '' ? Number(m.quantity) : null,
        instructions: m.instructions.trim() || null,
      }));
  };

  const persistConsultationAndRx = async ({ markComplete = false } = {}) => {
    if (!complaint.trim()) {
      setFormError('Main complaint is required.');
      return null;
    }
    if (markComplete && !diagnosis.trim()) {
      setFormError('Please enter a diagnosis before marking as Completed.');
      return null;
    }

    setFormError('');
    const clinicalPayload = {
      chief_complaint: complaint.trim(),
      diagnosis: diagnosis.trim() || null,
      clinical_notes: notes.trim() || null,
      advice: advice.trim() || null,
      blood_pressure: vitals.blood_pressure.trim() || null,
      pulse: vitals.pulse !== '' ? Number(vitals.pulse) : null,
      temperature: vitals.temperature !== '' ? Number(vitals.temperature).toFixed(2) : null,
      weight: vitals.weight !== '' ? Number(vitals.weight).toFixed(2) : null,
    };

    let savedCon;
    if (consultationId) {
      savedCon = await consultationService.update(consultationId, clinicalPayload);
    } else {
      savedCon = await consultationService.create({
        appointment_id: appointment.id,
        ...clinicalPayload,
      });
      setConsultationId(savedCon.id);
    }

    const medsPayload = buildValidMedicinesPayload();
    if (prescriptionId) {
      const updatedRx = await prescriptionService.update(prescriptionId, {
        notes: rxNotes.trim() || null,
        ...(medsPayload.length > 0 ? { medicines: medsPayload } : {}),
      });
      setPrescriptionId(updatedRx.id);
      setPrescriptionDate(updatedRx.prescription_date);
      setMedications(
        updatedRx.medicines.map((m) => ({
          id: m.id,
          medicine_name: m.medicine_name || '',
          strength: m.strength || '',
          dosage: m.dosage || '',
          frequency: m.frequency || '',
          duration: m.duration || '',
          quantity: m.quantity != null ? String(m.quantity) : '',
          instructions: m.instructions || '',
        }))
      );
    } else if (medsPayload.length > 0) {
      const createdRx = await consultationService.createPrescription(savedCon.id, {
        notes: rxNotes.trim() || null,
        medicines: medsPayload,
      });
      setPrescriptionId(createdRx.id);
      setPrescriptionDate(createdRx.prescription_date);
      setMedications(
        createdRx.medicines.map((m) => ({
          id: m.id,
          medicine_name: m.medicine_name || '',
          strength: m.strength || '',
          dosage: m.dosage || '',
          frequency: m.frequency || '',
          duration: m.duration || '',
          quantity: m.quantity != null ? String(m.quantity) : '',
          instructions: m.instructions || '',
        }))
      );
    }

    if (markComplete) {
      const updatedAppt = await appointmentService.updateStatus(
        appointment.id,
        APPOINTMENT_STATUS.COMPLETED
      );
      setAppointment(updatedAppt);
    }

    return savedCon;
  };

  const onSaveConsultation = async () => {
    if (saving || isCompleted) return;
    setSaving(true);
    try {
      const saved = await persistConsultationAndRx({ markComplete: false });
      if (saved) showToast('Consultation and prescription saved.', 'success');
    } catch (err) {
      setFormError(err.message || 'Unable to save consultation.');
      showToast(err.message || 'Save failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const onMarkCompleted = async () => {
    if (saving || isCompleted) return;
    setSaving(true);
    try {
      const saved = await persistConsultationAndRx({ markComplete: true });
      if (!saved) return;
      showToast(
        `Consultation completed for ${patient.full_name} (${appointment.appointment_code}).`,
        'success'
      );
      navigate('/doctor/dashboard');
    } catch (err) {
      setFormError(err.message || 'Unable to complete consultation.');
      showToast(err.message || 'Completion failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const onPrintPrescription = async () => {
    if (!isCompleted && !saving) {
      setSaving(true);
      try {
        await persistConsultationAndRx({ markComplete: false });
      } catch (err) {
        setFormError(err.message || 'Unable to save before printing.');
        setSaving(false);
        return;
      } finally {
        setSaving(false);
      }
    }
    setPrintOpen(true);
  };

  if (loading) {
    return (
      <div className="py-16">
        <LoadingIndicator label="Loading consultation workspace..." />
      </div>
    );
  }

  if (error || !appointment || !patient) {
    return (
      <div>
        <PageHeader
          title="Consultation Not Found"
          subtitle={error || 'This appointment could not be located or you lack access.'}
          breadcrumbs={[
            { label: 'Doctor', to: '/doctor/dashboard' },
            { label: "Today's Patients", to: '/doctor/queue' },
          ]}
        />
        <Card>
          <EmptyState
            title="Unable to open consultation"
            description={error || "Return to Today's Patients to select an assigned appointment."}
            action={
              <Button variant="primary" onClick={() => navigate('/doctor/queue')}>
                Back to Today&apos;s Patients
              </Button>
            }
          />
        </Card>
      </div>
    );
  }

  const previewMeds = medications.filter((m) => m.medicine_name.trim());

  return (
    <div>
      <PageHeader
        title={`Consultation — ${patient.full_name}`}
        subtitle={`${appointment.appointment_code} · ${formatDate(appointment.appointment_date)} at ${formatTime(appointment.appointment_time)}`}
        breadcrumbs={[
          { label: 'Doctor', to: '/doctor/dashboard' },
          { label: "Today's Patients", to: '/doctor/queue' },
          { label: appointment.appointment_code },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={ArrowLeft}
              onClick={() => navigate('/doctor/queue')}
            >
              Back
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={History}
              onClick={() => navigate(`/doctor/patients/${patient.id}/history`)}
            >
              Patient History
            </Button>
          </>
        }
      />

      {isCompleted && (
        <div className="mb-4 flex items-center gap-2.5 rounded-[10px] border border-success-border bg-success-soft px-4 py-2.5 text-xs text-success">
          <Lock className="h-4 w-4 shrink-0" />
          <span>
            This appointment is <strong>COMPLETED</strong> and opened in read-only mode. You can still print the prescription below.
          </span>
        </div>
      )}

      {formError && (
        <div
          role="alert"
          className="mb-4 rounded-[10px] border border-danger-border bg-danger-soft px-4 py-2.5 text-xs text-danger"
        >
          {formError}
        </div>
      )}

      {/* Patient Header Card */}
      <Card className="mb-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <Avatar name={patient.full_name} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-medium text-ink">{patient.full_name}</h2>
                <StatusBadge status={appointment.status} />
              </div>
              <p className="text-xs text-ink-muted mt-0.5 capitalize tabular-nums">
                {patient.patient_code} ·{' '}
                {patient.age != null ? `${patient.age} yrs` : '—'} ·{' '}
                {capitalize(patient.gender || '—')} · {patient.mobile_number}
              </p>
            </div>
          </div>
        </div>
      </Card>

      <div className="space-y-5">
        {/* Consultation Details */}
        <Card>
          <CardHeader
            title="Consultation"
            subtitle="Record complaint, diagnosis, notes, and treatment advice"
          />
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Main Complaint"
                required
                disabled={isCompleted}
                value={complaint}
                onChange={(e) => setComplaint(e.target.value)}
                placeholder="Patient's primary complaint"
              />
              <Input
                label="Diagnosis"
                required
                disabled={isCompleted}
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="Enter diagnosis"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Textarea
                label="Doctor Notes"
                rows={3}
                disabled={isCompleted}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Examination observations and clinical notes..."
              />
              <Textarea
                label="Treatment Advice"
                rows={3}
                disabled={isCompleted}
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                placeholder="Treatment plan, lifestyle guidance, follow-up..."
              />
            </div>
          </div>
        </Card>

        {/* Optional Vitals */}
        <Card>
          <CardHeader title="Vitals (Optional)" subtitle="Leave blank if not measured" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <VitalField
              label="Blood Pressure"
              unit="mmHg"
              disabled={isCompleted}
              placeholder="120/80"
              value={vitals.blood_pressure}
              onChange={(val) => setVitals((p) => ({ ...p, blood_pressure: val }))}
            />
            <VitalField
              label="Pulse"
              unit="bpm"
              disabled={isCompleted}
              placeholder="76"
              value={vitals.pulse}
              onChange={(val) => setVitals((p) => ({ ...p, pulse: val }))}
            />
            <VitalField
              label="Temperature"
              unit="°F"
              disabled={isCompleted}
              placeholder="98.6"
              value={vitals.temperature}
              onChange={(val) => setVitals((p) => ({ ...p, temperature: val }))}
            />
            <VitalField
              label="Weight"
              unit="kg"
              disabled={isCompleted}
              placeholder="70"
              value={vitals.weight}
              onChange={(val) => setVitals((p) => ({ ...p, weight: val }))}
            />
          </div>
        </Card>

        {/* Prescription Builder */}
        <Card>
          <CardHeader
            title="Prescription"
            subtitle="Existing medicines are updated in place by ID; newly added rows are appended without discarding saved records."
            action={
              !isCompleted && (
                <Button
                  size="xs"
                  variant="softTeal"
                  icon={Plus}
                  onClick={() => setMedications((prev) => [...prev, { ...EMPTY_MED }])}
                >
                  + Add Medicine
                </Button>
              )
            }
          />

          <div className="space-y-3">
            {medications.map((med, idx) => (
              <div
                key={med.id || `new_${idx}`}
                className="rounded-lg border border-line bg-[#F9FAFB] p-3.5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink">
                    <Pill className="h-3.5 w-3.5 text-teal-600" />
                    Medicine #{idx + 1}
                    {med.id && (
                      <span className="text-[10px] font-normal text-ink-muted">(saved)</span>
                    )}
                  </span>
                  {!isCompleted && !med.id && (
                    <button
                      type="button"
                      disabled={medications.length === 1}
                      onClick={() =>
                        setMedications((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove unsaved medicine row"
                      className="text-ink-muted hover:text-danger disabled:opacity-30"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                  <Input
                    label="Medicine Name"
                    disabled={isCompleted}
                    placeholder="e.g., Paracetamol"
                    value={med.medicine_name}
                    onChange={(e) => handleMedChange(idx, 'medicine_name', e.target.value)}
                    className="lg:col-span-2"
                  />
                  <Input
                    label="Strength"
                    disabled={isCompleted}
                    placeholder="500 mg"
                    value={med.strength}
                    onChange={(e) => handleMedChange(idx, 'strength', e.target.value)}
                  />
                  <Input
                    label="Dosage"
                    disabled={isCompleted}
                    placeholder="1 tablet"
                    value={med.dosage}
                    onChange={(e) => handleMedChange(idx, 'dosage', e.target.value)}
                  />
                  <Input
                    label="Frequency"
                    disabled={isCompleted}
                    placeholder="Twice daily"
                    value={med.frequency}
                    onChange={(e) => handleMedChange(idx, 'frequency', e.target.value)}
                  />
                  <Input
                    label="Duration"
                    disabled={isCompleted}
                    placeholder="5 days"
                    value={med.duration}
                    onChange={(e) => handleMedChange(idx, 'duration', e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  <Input
                    label="Quantity"
                    type="number"
                    min="1"
                    disabled={isCompleted}
                    placeholder="10"
                    value={med.quantity}
                    onChange={(e) => handleMedChange(idx, 'quantity', e.target.value)}
                  />
                  <Input
                    label="Instructions"
                    disabled={isCompleted}
                    placeholder="After meals"
                    value={med.instructions}
                    onChange={(e) => handleMedChange(idx, 'instructions', e.target.value)}
                    className="sm:col-span-3"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4">
            <Input
              label="General Prescription Notes (Optional)"
              disabled={isCompleted}
              placeholder="e.g., Stay hydrated, rest..."
              value={rxNotes}
              onChange={(e) => setRxNotes(e.target.value)}
            />
          </div>
        </Card>

        {/* Actions */}
        <Card padding="p-4">
          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {!isCompleted && (
              <Button
                variant="outline"
                icon={Save}
                loading={saving}
                disabled={saving}
                onClick={onSaveConsultation}
              >
                Save Consultation
              </Button>
            )}
            <Button
              variant="soft"
              icon={Printer}
              disabled={saving}
              onClick={onPrintPrescription}
            >
              Print Prescription
            </Button>
            {!isCompleted && (
              <Button
                variant="secondary"
                icon={CheckCircle2}
                loading={saving}
                disabled={saving}
                onClick={onMarkCompleted}
              >
                Mark as Completed
              </Button>
            )}
          </div>
        </Card>
      </div>

      {/* Printable Prescription Preview */}
      <Modal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        title="Prescription Preview"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setPrintOpen(false)}>
              Close
            </Button>
            <Button variant="primary" icon={Printer} onClick={() => window.print()}>
              Print
            </Button>
          </>
        }
      >
        <PrescriptionDocument
          prescription={{
            id: prescriptionId,
            prescription_date: prescriptionDate,
            notes: rxNotes,
            medicines: previewMeds,
          }}
          patient={patient}
          doctor={appointment.doctor}
          diagnosis={diagnosis}
          advice={advice}
        />
      </Modal>
    </div>
  );
}
