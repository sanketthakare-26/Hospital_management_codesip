import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Clock, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Avatar } from '../../components/common/Avatar';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { DataTable } from '../../components/tables/DataTable';
import { appointmentService } from '../../services';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { formatTime } from '../../utils/formatters';

export function DoctorQueuePage() {
  const navigate = useNavigate();

  const [todayList, setTodayList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(APPOINTMENT_STATUS.ONGOING);

  const loadQueue = useCallback(async () => {
    setError('');
    try {
      const res = await appointmentService.getToday();
      setTodayList(res.items || []);
    } catch (err) {
      setError(err.message || "Unable to load today's patients.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const ongoingCount = useMemo(
    () => todayList.filter((a) => a.status === APPOINTMENT_STATUS.ONGOING).length,
    [todayList]
  );
  const completedCount = useMemo(
    () => todayList.filter((a) => a.status === APPOINTMENT_STATUS.COMPLETED).length,
    [todayList]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todayList.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (a.patient_name || '').toLowerCase().includes(q) ||
        (a.appointment_code || '').toLowerCase().includes(q) ||
        (a.reason || '').toLowerCase().includes(q)
      );
    });
  }, [todayList, statusFilter, search]);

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
      key: 'reason',
      label: 'Reason for Visit',
      render: (a) => <p className="text-xs text-ink-muted max-w-xs truncate">{a.reason || '—'}</p>,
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
          Open Patient
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Today's Patients"
        subtitle={`${ongoingCount} Ongoing · ${completedCount} Completed assigned to you`}
        breadcrumbs={[
          { label: 'Doctor', to: '/doctor/dashboard' },
          { label: "Today's Patients" },
        ]}
        actions={
          <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadQueue}>
            Refresh
          </Button>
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
            placeholder="Search appointment code, patient name, or reason..."
            className="md:col-span-8"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={[
              { value: APPOINTMENT_STATUS.ONGOING, label: `Ongoing (${ongoingCount})` },
              { value: APPOINTMENT_STATUS.COMPLETED, label: `Completed (${completedCount})` },
              { value: 'all', label: `All Today (${todayList.length})` },
            ]}
            className="md:col-span-4"
          />
        </div>

        {loading ? (
          <div className="py-12">
            <LoadingIndicator label="Loading queue..." />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            emptyIcon={Clock}
            emptyTitle="No patients in this view"
            emptyDescription="Completed patients can be viewed under Completed or Patient History."
            onRowClick={(a) => navigate(`/doctor/consultation/${a.id}`)}
          />
        )}
      </Card>
    </div>
  );
}
