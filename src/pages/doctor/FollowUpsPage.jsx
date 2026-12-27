import { useMemo, useState } from 'react';
import { CalendarHeart, CalendarPlus, CheckCircle2, Plus } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Badge } from '../../components/common/Badge';
import { Tabs } from '../../components/common/Tabs';
import { Modal } from '../../components/common/Modal';
import { Avatar } from '../../components/common/Avatar';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { Input } from '../../components/forms/Input';
import { Textarea } from '../../components/forms/Textarea';
import { DataTable } from '../../components/tables/DataTable';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { TIME_SLOTS } from '../../utils/constants';
import { formatDate, formatTime, getFullName, getTodayISO } from '../../utils/formatters';

export function FollowUpsPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const {
    patients,
    doctors,
    consultations,
    followUps,
    patientMap,
    doctorMap,
    bookAppointment,
    createFollowUp,
    updateFollowUpStatus,
  } = useAppData();

  const doctorId = user?.doctor_id || 'doc_1';
  const today = getTodayISO();

  const [tab, setTab] = useState('upcoming');
  const [search, setSearch] = useState('');
  const [doctorFilter, setDoctorFilter] = useState(doctorId);
  const [completedConsultIds, setCompletedConsultIds] = useState(() => new Set());
  const [createOpen, setCreateOpen] = useState(false);

  const [form, setForm] = useState({
    patient_id: patients[0]?.id || '',
    doctor_id: doctorId,
    follow_up_date: today,
    preferred_time: '10:30',
    reason: '',
    instructions: '',
  });

  // Merge explicitly scheduled follow-ups + consultation-recommended follow-up dates
  const unifiedList = useMemo(() => {
    const manual = followUps.map((f) => ({
      ...f,
      source: 'scheduled',
      done: f.status === 'completed' || f.status === 'booked',
    }));
    const fromConsults = consultations
      .filter((c) => c.follow_up_date)
      .map((c) => ({
        id: `con_${c.id}`,
        consult_id: c.id,
        patient_id: c.patient_id,
        doctor_id: c.doctor_id,
        follow_up_date: c.follow_up_date,
        preferred_time: '11:00',
        reason: c.diagnosis || c.chief_complaint || 'Follow-up review',
        instructions: c.follow_up_advice || '',
        status: completedConsultIds.has(c.id) ? 'booked' : 'scheduled',
        source: 'consultation',
        done: completedConsultIds.has(c.id),
      }));
    return [...manual, ...fromConsults].sort((a, b) =>
      a.follow_up_date.localeCompare(b.follow_up_date)
    );
  }, [followUps, consultations, completedConsultIds]);

  const scoped = useMemo(() => {
    if (!doctorFilter) return unifiedList;
    return unifiedList.filter((item) => item.doctor_id === doctorFilter);
  }, [unifiedList, doctorFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scoped.filter((item) => {
      if (tab === 'upcoming' && (item.done || item.follow_up_date <= today)) return false;
      if (tab === 'today' && (item.done || item.follow_up_date !== today)) return false;
      if (tab === 'overdue' && (item.done || item.follow_up_date >= today)) return false;
      if (tab === 'done' && !item.done) return false;
      if (!q) return true;
      return (
        getFullName(patientMap[item.patient_id]).toLowerCase().includes(q) ||
        (item.reason || '').toLowerCase().includes(q) ||
        (item.instructions || '').toLowerCase().includes(q)
      );
    });
  }, [scoped, tab, search, today, patientMap]);

  const tabs = [
    {
      value: 'upcoming',
      label: 'Upcoming',
      count: scoped.filter((i) => !i.done && i.follow_up_date > today).length,
    },
    {
      value: 'today',
      label: 'Due Today',
      count: scoped.filter((i) => !i.done && i.follow_up_date === today).length,
    },
    {
      value: 'overdue',
      label: 'Overdue',
      count: scoped.filter((i) => !i.done && i.follow_up_date < today).length,
    },
    {
      value: 'done',
      label: 'Completed / Booked',
      count: scoped.filter((i) => i.done).length,
    },
  ];

  const handleCreate = (e) => {
    e.preventDefault();
    if (!form.patient_id || !form.doctor_id || !form.follow_up_date || !form.reason.trim()) {
      showToast('Please complete patient, doctor, date, and reason fields.', 'error');
      return;
    }
    createFollowUp(form);
    setCreateOpen(false);
    setForm({
      patient_id: patients[0]?.id || '',
      doctor_id: doctorId,
      follow_up_date: today,
      preferred_time: '10:30',
      reason: '',
      instructions: '',
    });
    showToast('Follow-up scheduled successfully.', 'success');
  };

  const handleBookSlot = (item) => {
    const created = bookAppointment({
      patient_id: item.patient_id,
      doctor_id: item.doctor_id,
      appointment_date: item.follow_up_date >= today ? item.follow_up_date : today,
      time_slot: item.preferred_time || '11:00',
      visit_type: 'follow_up',
      reason: `Follow-up: ${item.reason}`,
      notes: item.instructions || 'Booked from Doctor Follow-ups.',
    });
    if (item.source === 'consultation') {
      setCompletedConsultIds((prev) => new Set(prev).add(item.consult_id));
    } else {
      updateFollowUpStatus(item.id, 'booked');
    }
    showToast(`Follow-up appointment booked (${created.appointment_code}).`, 'success');
  };

  const handleMarkDone = (item) => {
    if (item.source === 'consultation') {
      setCompletedConsultIds((prev) => new Set(prev).add(item.consult_id));
    } else {
      updateFollowUpStatus(item.id, 'completed');
    }
    showToast('Follow-up marked as completed.', 'info');
  };

  const columns = [
    {
      key: 'patient',
      label: 'Patient',
      sortable: true,
      sortValue: (i) => getFullName(patientMap[i.patient_id]),
      render: (i) => {
        const p = patientMap[i.patient_id];
        return (
          <div className="flex items-center gap-2.5">
            <Avatar name={getFullName(p)} size="sm" />
            <div>
              <p className="text-sm font-medium text-ink">{getFullName(p)}</p>
              <p className="text-[11px] text-ink-muted tabular-nums">{p?.phone}</p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'doctor',
      label: 'Doctor',
      render: (i) => (
        <span className="text-xs text-ink-muted">
          {doctorMap[i.doctor_id]?.full_name || '—'}
        </span>
      ),
    },
    {
      key: 'schedule',
      label: 'Date & Preferred Time',
      sortable: true,
      sortValue: (i) => i.follow_up_date,
      render: (i) => {
        const isOverdue = !i.done && i.follow_up_date < today;
        const isToday = !i.done && i.follow_up_date === today;
        return (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink tabular-nums">
              {formatDate(i.follow_up_date)} · {formatTime(i.preferred_time)}
            </span>
            {isOverdue && <Badge tone="danger" size="xs">Overdue</Badge>}
            {isToday && <Badge tone="warning" size="xs">Today</Badge>}
          </div>
        );
      },
    },
    {
      key: 'reason',
      label: 'Reason & Instructions',
      render: (i) => (
        <div className="max-w-xs">
          <p className="text-sm text-ink truncate">{i.reason}</p>
          {i.instructions && (
            <p className="text-[11px] text-ink-muted truncate">{i.instructions}</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (i) =>
        i.done ? (
          <Badge tone="success" dot>
            {i.status === 'booked' ? 'Booked' : 'Done'}
          </Badge>
        ) : (
          <div className="inline-flex items-center gap-1.5">
            <Button
              size="xs"
              variant="softTeal"
              icon={CalendarPlus}
              onClick={() => handleBookSlot(i)}
            >
              Book Slot
            </Button>
            <Button
              size="xs"
              variant="ghost"
              icon={CheckCircle2}
              onClick={() => handleMarkDone(i)}
            >
              Done
            </Button>
          </div>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Follow-up Management"
        subtitle="Schedule follow-up visits, track upcoming and overdue reviews, and book appointments directly."
        breadcrumbs={[
          { label: 'Doctor Portal', to: '/doctor/dashboard' },
          { label: 'Follow-ups' },
        ]}
        actions={
          <Button variant="secondary" size="sm" icon={Plus} onClick={() => setCreateOpen(true)}>
            Schedule Follow-up
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 mb-4">
          <Tabs tabs={tabs} activeTab={tab} onChange={setTab} />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Search patient, reason, or instructions..."
              className="md:col-span-8"
            />
            <Select
              value={doctorFilter}
              onChange={(e) => setDoctorFilter(e.target.value)}
              placeholder="All Doctors"
              options={doctors.map((d) => ({ value: d.id, label: d.full_name }))}
              className="md:col-span-4"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          emptyIcon={CalendarHeart}
          emptyTitle="No follow-ups in this view"
          emptyDescription="Schedule a new follow-up or switch status tabs."
        />
      </Card>

      {/* Schedule Follow-up Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Schedule Follow-up"
        subtitle="Ready to sync with FastAPI /follow-ups endpoints."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button variant="secondary" icon={CalendarHeart} onClick={handleCreate}>
              Save Follow-up
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Patient"
              required
              value={form.patient_id}
              onChange={(e) => setForm((p) => ({ ...p, patient_id: e.target.value }))}
              options={patients.map((p) => ({
                value: p.id,
                label: `${getFullName(p)} (${p.mrn})`,
              }))}
            />
            <Select
              label="Doctor"
              required
              value={form.doctor_id}
              onChange={(e) => setForm((p) => ({ ...p, doctor_id: e.target.value }))}
              options={doctors.map((d) => ({
                value: d.id,
                label: `${d.full_name} (${d.department})`,
              }))}
            />
            <Input
              label="Follow-up Date"
              type="date"
              required
              min={today}
              value={form.follow_up_date}
              onChange={(e) => setForm((p) => ({ ...p, follow_up_date: e.target.value }))}
            />
            <Select
              label="Preferred Time"
              value={form.preferred_time}
              onChange={(e) => setForm((p) => ({ ...p, preferred_time: e.target.value }))}
              options={TIME_SLOTS.map((s) => ({ value: s, label: formatTime(s) }))}
            />
          </div>
          <Input
            label="Reason"
            required
            placeholder="e.g., Review lipid profile & blood pressure log"
            value={form.reason}
            onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
          />
          <Textarea
            label="Instructions"
            rows={3}
            placeholder="Bring previous lab reports, home BP chart..."
            value={form.instructions}
            onChange={(e) => setForm((p) => ({ ...p, instructions: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  );
}
