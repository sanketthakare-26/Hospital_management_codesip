import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, Eye, CalendarPlus, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Avatar } from '../../components/common/Avatar';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { DataTable } from '../../components/tables/DataTable';
import { appointmentService, doctorService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { formatTime } from '../../utils/formatters';

export function QueueManagementPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [todayQueue, setTodayQueue] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const [search, setSearch] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState(APPOINTMENT_STATUS.ONGOING);

  const loadQueue = useCallback(async () => {
    setError('');
    try {
      const [queueRes, docRes] = await Promise.all([
        appointmentService.getToday(),
        doctorService.list({ is_active: true, page: 1, page_size: 100 }),
      ]);
      setTodayQueue(queueRes.items || []);
      setDoctors(docRes.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load live queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const ongoingCount = useMemo(
    () => todayQueue.filter((a) => a.status === APPOINTMENT_STATUS.ONGOING).length,
    [todayQueue]
  );
  const completedCount = useMemo(
    () => todayQueue.filter((a) => a.status === APPOINTMENT_STATUS.COMPLETED).length,
    [todayQueue]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todayQueue.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (doctorFilter && String(a.doctor_id) !== String(doctorFilter)) return false;
      if (!q) return true;
      return (
        (a.appointment_code || '').toLowerCase().includes(q) ||
        (a.patient_name || '').toLowerCase().includes(q) ||
        (a.doctor_name || '').toLowerCase().includes(q) ||
        String(a.patient_id).includes(q)
      );
    });
  }, [todayQueue, statusFilter, doctorFilter, search]);

  const handleStatusChange = async (apt, nextStatus) => {
    setUpdatingId(apt.id);
    try {
      await appointmentService.updateStatus(apt.id, nextStatus);
      showToast(
        nextStatus === APPOINTMENT_STATUS.COMPLETED
          ? `${apt.appointment_code} marked Completed and moved to history.`
          : `${apt.appointment_code} restored to Ongoing queue.`,
        nextStatus === APPOINTMENT_STATUS.COMPLETED ? 'success' : 'info'
      );
      await loadQueue();
    } catch (err) {
      showToast(err.message || 'Failed to update appointment status.', 'error');
    } finally {
      setUpdatingId(null);
    }
  };

  const columns = [
    {
      key: 'appointment_code',
      label: 'Appointment #',
      sortable: true,
      render: (a) => (
        <span className="inline-flex min-w-[54px] justify-center rounded-md bg-navy-900 px-2 py-1 text-xs font-medium text-white tabular-nums whitespace-nowrap">
          {a.appointment_code}
        </span>
      ),
    },
    {
      key: 'patient_name',
      label: 'Patient Name',
      sortable: true,
      render: (a) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={a.patient_name} size="sm" />
          <div>
            <p className="text-sm font-medium text-ink">{a.patient_name}</p>
            <p className="text-[11px] text-ink-muted tabular-nums">ID #{a.patient_id}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'doctor_name',
      label: 'Doctor',
      sortable: true,
      render: (a) => <p className="text-[13px] font-medium text-ink">{a.doctor_name}</p>,
    },
    {
      key: 'appointment_time',
      label: 'Appointment Time',
      sortable: true,
      render: (a) => (
        <span className="text-xs font-medium text-ink tabular-nums">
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
      render: (a) => (
        <div className="inline-flex items-center gap-1.5">
          <Button
            size="xs"
            variant="ghost"
            icon={Eye}
            onClick={() => navigate(`/reception/patients/${a.patient_id}`)}
          >
            View
          </Button>
          {a.status === APPOINTMENT_STATUS.ONGOING ? (
            <Button
              size="xs"
              variant="softTeal"
              icon={CheckCircle2}
              loading={updatingId === a.id}
              disabled={updatingId === a.id}
              onClick={() => handleStatusChange(a, APPOINTMENT_STATUS.COMPLETED)}
            >
              Mark Completed
            </Button>
          ) : (
            <Button
              size="xs"
              variant="outline"
              loading={updatingId === a.id}
              disabled={updatingId === a.id}
              onClick={() => handleStatusChange(a, APPOINTMENT_STATUS.ONGOING)}
            >
              Reopen
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Live Queue"
        subtitle={`${ongoingCount} Ongoing · ${completedCount} Completed today`}
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Live Queue' },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadQueue}>
              Refresh
            </Button>
            <Button
              variant="secondary"
              size="sm"
              icon={CalendarPlus}
              onClick={() => navigate('/reception/appointments')}
            >
              + Book Appointment
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-xs text-danger"
        >
          {error}
        </div>
      )}

      <Card>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search appointment code, patient name, or doctor..."
            className="md:col-span-6"
          />
          <Select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            placeholder="All Doctors"
            options={doctors.map((d) => ({ value: String(d.id), label: d.full_name }))}
            className="md:col-span-3"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: APPOINTMENT_STATUS.ONGOING, label: `Ongoing (${ongoingCount})` },
              { value: APPOINTMENT_STATUS.COMPLETED, label: `Completed (${completedCount})` },
              { value: 'all', label: `All Today (${todayQueue.length})` },
            ]}
            className="md:col-span-3"
          />
        </div>

        {loading ? (
          <div className="py-12">
            <LoadingIndicator label="Loading live queue..." />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            emptyIcon={Clock}
            emptyTitle={
              statusFilter === APPOINTMENT_STATUS.ONGOING
                ? 'No ongoing patients in the queue'
                : 'No queue records match your filters'
            }
            emptyDescription="Completed patients remain available under Completed or in Patient List."
          />
        )}
      </Card>
    </div>
  );
}
