import { useMemo, useState } from 'react';
import { FlaskConical, Plus, CheckCircle2, FileText } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { DataTable } from '../../components/tables/DataTable';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Tabs } from '../../components/common/Tabs';
import { Modal } from '../../components/common/Modal';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { Input } from '../../components/forms/Input';
import { Textarea } from '../../components/forms/Textarea';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { formatDate, getFullName, getTodayISO } from '../../utils/formatters';

const CATEGORIES = [
  'Biochemistry',
  'Hematology',
  'Cardiology',
  'Microbiology',
  'Radiology / Imaging',
  'Pathology',
];

export function LaboratoryOrdersPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    labOrders,
    patients,
    appointments,
    consultations,
    patientMap,
    createLabOrder,
    updateLabOrder,
  } = useAppData();

  const doctorId = user?.doctor_id || 'doc_1';
  const [statusTab, setStatusTab] = useState('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [resultTarget, setResultTarget] = useState(null);
  const [resultText, setResultText] = useState('');

  const [form, setForm] = useState({
    patient_id: patients[0]?.id || '',
    encounter_id: '',
    category: CATEGORIES[0],
    test_name: '',
    priority: 'normal',
    notes: '',
    ordered_date: getTodayISO(),
  });

  const patientEncounters = useMemo(() => {
    const list = [];
    consultations
      .filter((c) => c.patient_id === form.patient_id)
      .forEach((c) => {
        list.push({
          value: c.id,
          label: `${c.id.toUpperCase()} — ${formatDate(c.consultation_date, 'short')} (${c.diagnosis || 'Consultation'})`,
        });
      });
    appointments
      .filter((a) => a.patient_id === form.patient_id)
      .forEach((a) => {
        list.push({
          value: a.appointment_code || a.id,
          label: `${a.appointment_code || a.token_number} — ${formatDate(a.appointment_date, 'short')} (${a.reason})`,
        });
      });
    return list;
  }, [consultations, appointments, form.patient_id]);

  const myOrders = useMemo(
    () => labOrders.filter((o) => o.doctor_id === doctorId),
    [labOrders, doctorId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myOrders.filter((o) => {
      if (statusTab !== 'all' && o.status !== statusTab) return false;
      if (!q) return true;
      return (
        o.order_number.toLowerCase().includes(q) ||
        o.test_name.toLowerCase().includes(q) ||
        o.category.toLowerCase().includes(q) ||
        (o.encounter_id || o.consultation_id || '').toLowerCase().includes(q) ||
        getFullName(patientMap[o.patient_id]).toLowerCase().includes(q)
      );
    });
  }, [myOrders, statusTab, search, patientMap]);

  const tabs = [
    { value: 'all', label: 'All Orders', count: myOrders.length },
    {
      value: 'ordered',
      label: 'Ordered',
      count: myOrders.filter((o) => o.status === 'ordered').length,
    },
    {
      value: 'sample_collected',
      label: 'Sample Collected',
      count: myOrders.filter((o) => o.status === 'sample_collected').length,
    },
    {
      value: 'completed',
      label: 'Completed',
      count: myOrders.filter((o) => o.status === 'completed').length,
    },
  ];

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.patient_id || !form.test_name.trim()) {
      showToast('Select a patient and specify the test name.', 'error');
      return;
    }
    const created = createLabOrder({
      patient_id: form.patient_id,
      doctor_id: doctorId,
      consultation_id: form.encounter_id || null,
      encounter_id: form.encounter_id || null,
      category: form.category,
      test_name: form.test_name.trim(),
      priority: form.priority,
      notes: form.notes.trim(),
      ordered_date: form.ordered_date || getTodayISO(),
    });
    setCreateOpen(false);
    setForm({
      patient_id: patients[0]?.id || '',
      encounter_id: '',
      category: CATEGORIES[0],
      test_name: '',
      priority: 'normal',
      notes: '',
      ordered_date: getTodayISO(),
    });
    showToast(`Lab order ${created.order_number} submitted.`, 'success');
  };

  const handleSaveResult = () => {
    updateLabOrder(resultTarget.id, {
      status: 'completed',
      result_summary: resultText.trim() || 'Reviewed.',
    });
    showToast(`Result saved for ${resultTarget.order_number}.`, 'success');
    setResultTarget(null);
    setResultText('');
  };

  const columns = [
    {
      key: 'order_number',
      label: 'Order #',
      sortable: true,
      render: (o) => (
        <div>
          <p className="text-sm font-medium text-ink tabular-nums">{o.order_number}</p>
          <p className="text-[11px] text-ink-muted tabular-nums">
            {o.encounter_id || o.consultation_id || 'Standalone'}
          </p>
        </div>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      sortable: true,
      sortValue: (o) => getFullName(patientMap[o.patient_id]),
      render: (o) => {
        const p = patientMap[o.patient_id];
        return (
          <div>
            <p className="text-sm font-medium text-ink">{getFullName(p)}</p>
            <p className="text-[11px] text-ink-muted tabular-nums">{p?.mrn}</p>
          </div>
        );
      },
    },
    {
      key: 'test_name',
      label: 'Test & Category',
      sortable: true,
      render: (o) => (
        <div>
          <p className="text-sm font-medium text-ink">{o.test_name}</p>
          <p className="text-[11px] text-ink-muted">{o.category}</p>
        </div>
      ),
    },
    {
      key: 'ordered_date',
      label: 'Order Date',
      sortable: true,
      render: (o) => (
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap">
          {formatDate(o.ordered_date)}
        </span>
      ),
    },
    {
      key: 'priority',
      label: 'Priority',
      render: (o) => <StatusBadge status={o.priority} dot={false} />,
    },
    {
      key: 'status',
      label: 'Status',
      render: (o) => <StatusBadge status={o.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (o) => (
        <div className="inline-flex items-center gap-1.5">
          {o.status === 'ordered' && (
            <Button
              size="xs"
              variant="outline"
              onClick={() => {
                updateLabOrder(o.id, { status: 'sample_collected' });
                showToast(`Sample collected for ${o.order_number}.`, 'info');
              }}
            >
              Sample Collected
            </Button>
          )}
          {o.status !== 'completed' ? (
            <Button
              size="xs"
              variant="softTeal"
              icon={CheckCircle2}
              onClick={() => {
                setResultTarget(o);
                setResultText(o.result_summary || '');
              }}
            >
              Enter Result
            </Button>
          ) : (
            <Button
              size="xs"
              variant="ghost"
              icon={FileText}
              onClick={() => {
                setResultTarget(o);
                setResultText(o.result_summary || '');
              }}
            >
              View Result
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Laboratory Orders"
        subtitle="Create diagnostic orders linked to encounters, track statuses, and review results."
        breadcrumbs={[
          { label: 'Doctor Portal', to: '/doctor/dashboard' },
          { label: 'Laboratory Orders' },
        ]}
        actions={
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => setCreateOpen(true)}>
            Create Lab Order
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
          <Tabs tabs={tabs} activeTab={statusTab} onChange={setStatusTab} />
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search order #, encounter, patient, test..."
            className="w-full md:w-72"
          />
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          emptyIcon={FlaskConical}
          emptyTitle="No laboratory orders found"
          emptyDescription="Create a new diagnostic order linked to a patient encounter."
        />
      </Card>

      {/* Create Lab Order Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Laboratory Order"
        subtitle="Fields structured for FastAPI / SQLAlchemy integration."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="secondary" icon={Plus} onClick={handleCreate}>Submit Order</Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Patient"
              required
              value={form.patient_id}
              onChange={(e) =>
                setForm((p) => ({ ...p, patient_id: e.target.value, encounter_id: '' }))
              }
              options={patients.map((p) => ({
                value: p.id,
                label: `${getFullName(p)} (${p.mrn})`,
              }))}
            />
            <Select
              label="Encounter ID"
              placeholder="Optional / Standalone order"
              value={form.encounter_id}
              onChange={(e) => setForm((p) => ({ ...p, encounter_id: e.target.value }))}
              options={patientEncounters}
            />
            <Select
              label="Test Category"
              required
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              options={CATEGORIES}
            />
            <Input
              label="Test Name"
              required
              placeholder="e.g., Complete Blood Count (CBC)"
              value={form.test_name}
              onChange={(e) => setForm((p) => ({ ...p, test_name: e.target.value }))}
            />
            <Select
              label="Priority"
              value={form.priority}
              onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
              options={[
                { value: 'normal', label: 'Routine' },
                { value: 'urgent', label: 'Urgent / STAT' },
              ]}
            />
            <Input
              label="Order Date"
              type="date"
              required
              value={form.ordered_date}
              onChange={(e) => setForm((p) => ({ ...p, ordered_date: e.target.value }))}
            />
          </div>

          <Textarea
            label="Doctor Instructions"
            rows={3}
            placeholder="Fasting requirement, specimen timing, clinical indication..."
            value={form.notes}
            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
          />
        </form>
      </Modal>

      {/* Result Modal */}
      <Modal
        open={Boolean(resultTarget)}
        onClose={() => setResultTarget(null)}
        title={resultTarget ? `Lab Result — ${resultTarget.order_number}` : ''}
        subtitle={resultTarget ? resultTarget.test_name : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setResultTarget(null)}>Close</Button>
            {resultTarget?.status !== 'completed' && (
              <Button variant="secondary" icon={CheckCircle2} onClick={handleSaveResult}>
                Save &amp; Mark Completed
              </Button>
            )}
          </>
        }
      >
        {resultTarget && (
          <div className="space-y-4">
            <div className="rounded-lg border border-line bg-[#F9FAFB] p-3 text-xs space-y-1">
              <p className="font-medium text-ink">
                Patient: {getFullName(patientMap[resultTarget.patient_id])}
              </p>
              <p className="text-ink-muted">
                Doctor Instructions: {resultTarget.notes || '—'}
              </p>
            </div>
            <Textarea
              label="Result Summary"
              rows={4}
              readOnly={resultTarget.status === 'completed'}
              placeholder="Enter verified findings and reference interpretation..."
              value={resultText}
              onChange={(e) => setResultText(e.target.value)}
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
