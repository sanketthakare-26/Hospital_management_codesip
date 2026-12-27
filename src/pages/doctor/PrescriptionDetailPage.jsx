import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, FileText } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { EmptyState } from '../../components/common/EmptyState';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { PrescriptionDocument } from './PrescriptionDocument';
import { consultationService, patientService, prescriptionService } from '../../services';

export function PrescriptionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [prescription, setPrescription] = useState(null);
  const [patient, setPatient] = useState(null);
  const [consultation, setConsultation] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    prescriptionService
      .getById(id)
      .then(async (rx) => {
        if (cancelled) return;
        setPrescription(rx);
        const [pat, con] = await Promise.all([
          patientService.getById(rx.patient_id).catch(() => rx.patient),
          consultationService.getById(rx.consultation_id).catch(() => null),
        ]);
        if (!cancelled) {
          setPatient(pat);
          setConsultation(con);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Prescription could not be loaded.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="py-16">
        <LoadingIndicator label="Loading prescription..." />
      </div>
    );
  }

  if (error || !prescription) {
    return (
      <div>
        <PageHeader
          title="Prescription Not Found"
          subtitle={error || 'The requested prescription record could not be located.'}
          breadcrumbs={[
            { label: 'Doctor', to: '/doctor/dashboard' },
            { label: 'Patient History', to: '/doctor/patients' },
            { label: 'Not Found' },
          ]}
        />
        <Card>
          <EmptyState
            icon={FileText}
            title="Prescription record unavailable"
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

  return (
    <div>
      <div className="print:hidden">
        <PageHeader
          title={`RX-${prescription.id}`}
          subtitle={`Prescription for ${patient?.full_name || prescription.patient?.full_name} (${patient?.patient_code || prescription.patient?.patient_code || '—'})`}
          breadcrumbs={[
            { label: 'Doctor', to: '/doctor/dashboard' },
            { label: 'Patient History', to: '/doctor/patients' },
            { label: `RX-${prescription.id}` },
          ]}
          actions={
            <>
              <Button
                variant="outline"
                size="sm"
                icon={ArrowLeft}
                onClick={() => navigate(-1)}
              >
                Back
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={Printer}
                onClick={() => window.print()}
              >
                Print Prescription
              </Button>
            </>
          }
        />
      </div>

      <div className="max-w-3xl mx-auto">
        <PrescriptionDocument
          prescription={prescription}
          patient={patient || prescription.patient}
          doctor={prescription.doctor}
          diagnosis={consultation?.diagnosis}
          advice={consultation?.advice}
        />
      </div>
    </div>
  );
}
