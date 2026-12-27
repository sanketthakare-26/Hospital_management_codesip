import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, Play, Check, X } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Tabs } from '../../components/common/Tabs';
import { SearchField } from '../../components/forms/SearchField';
import { Input } from '../../components/forms/Input';
import { DataTable } from '../../components/tables/DataTable';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { capitalize, formatDate, formatTime, getFullName } from '../../utils/formatters';

export function DoctorAppointmentsPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { showToast } = useToast();
  const { appointments, patientMap, updateAppointmentStatus } = useAppData();

  const doctorId = user?.doctor_id || 'doc_1';
  const [statusTab, setStatusTab] = useState('all');
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const myApts = useMemo(
    () => appointments.filter((a) => a.doctor_id === doctorId),
    [appointments, doctorId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return myApts
      .filter((a) => {
        if (statusTab !== 'all' && a.status !== statusTab) return false;
        if (dateFilter && a.appointment_date !== dateFilter) return false;
        if (!q) return true;
        return (
          getFullName(patientMap[a.patient_id]).toLowerCase().includes(q) ||
          (a.appointment_code || '').toLowerCase().includes(q) ||
          a.token_number.toLowerCase().includes(q) ||
          a.reason.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const cmp = b.appointment_date.localeCompare(a.appointment_date);
        return cmp !== 0 ? cmp : a.time_slot.localeCompare(b.time_slot);
      });
  }, [myApts, statusTab, dateFilter, search, patientMap]);

  const tabs = [
    { value: 'all', label: 'All', count: myApts.length },
    {
      value: APPOINTMENT_STATUS.PENDING,
      label: 'Pending Review',
      count: myApts.filter((a) => a.status === APPOINTMENT_STATUS.PENDING).length,
    },
    {
      value: APPOINTMENT_STATUS.ACCEPTED,
      label: 'Accepted',
      count: myApts.filter((a) => a.status === APPOINTMENT_STATUS.ACCEPTED).length,
    },
    {
      value: APPOINTMENT_STATUS.WAITING,
      label: 'Waiting',
      count: myApts.filter((a) => a.status === APPOINTMENT_STATUS.WAITING).length,
    },
    {
      value: APPOINTMENT_STATUS.COMPLETED,
      label: 'Completed',
      count: myApts.filter((a) => a.status === APPOINTMENT_STATUS.COMPLETED).length,
    },
  ];

  const columns = [
    {
      key: 'token',
      label: 'Token / ID',
      sortable: true,
      sortValue: (a) => a.token_number,
      render: (a) => (
        <div>
          <span className="inline-flex rounded-md bg-navy-50 border border-navy-200 px-2 py-0.5 text-xs font-medium text-navy-900 tabular-nums">
            {a.token_number}
          </span>
          {a.appointment_code && (
            <p className="text-[11px] text-ink-muted tabular-nums mt-0.5">
              {a.appointment_code}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      sortable: true,
      sortValue: (a) => getFullName(patientMap[a.patient_id]),
      render: (a) => {
        const p = patientMap[a.patient_id];
        return (
          <div>
            <p className="text-sm font-medium text-ink">{getFullName(p)}</p>
            <p className="text-[11px] text-ink-muted tabular-nums">{p?.mrn}</p>
          </div>
        );
      },
    },
    {
      key: 'date',
      label: 'Date & Time',
      sortable: true,
      sortValue: (a) => `${a.appointment_date} ${a.time_slot}`,
      render: (a) => (
        <div className="text-xs tabular-nums">
          <p className="font-medium text-ink">{formatDate(a.appointment_date)}</p>
          <p className="text-ink-muted">{formatTime(a.time_slot)}</p>
        </div>
      ),
    },
    {
      key: 'visit_type',
      label: 'Type',
      render: (a) => (
        <span className="text-xs font-medium text-ink-muted">
          {capitalize(a.visit_type)}
        </span>
      ),
    },
    {
      key: 'reason',
      label: 'Reason',
      render: (a) => (
        <p className="text-xs text-ink-muted max-w-[220px] truncate" title={a.reason}>
          {a.reason}
        </p>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (a) => <StatusBadge status={a.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      align: 'right',
      render: (a) => {
        if (a.status === APPOINTMENT_STATUS.PENDING) {
          return (
            <div className="inline-flex items-center gap-1.5">
              <Button
                size="xs"
                variant="secondary"
                icon={Check}
                onClick={() => {
                  updateAppointmentStatus(a.id, APPOINTMENT_STATUS.ACCEPTED);
                  showToast(`Accepted ${a.appointment_code || a.token_number}.`, 'success');
                }}
              >
                Accept
              </Button>
              <Button
                size="xs"
                variant="dangerOutline"
                icon={X}
                onClick={() => {
                  updateAppointmentStatus(a.id, APPOINTMENT_STATUS.DECLINED);
                  showToast(`Declined ${a.appointment_code || a.token_number}.`, 'info');
                }}
              >
                Decline
              </Button>
            </div>
          );
        }
        if (
          a.status === APPOINTMENT_STATUS.DECLINED ||
          a.status === APPOINTMENT_STATUS.CANCELLED
        ) {
          return <span className="text-xs text-ink-muted">—</span>;
        }
        return (
          <Button
            size="xs"
            variant={a.status === APPOINTMENT_STATUS.COMPLETED ? 'outline' : 'softTeal'}
            icon={Play}
            onClick={() => {
              if (
                a.status === APPOINTMENT_STATUS.WAITING ||
                a.status === APPOINTMENT_STATUS.ACCEPTED ||
                a.status === APPOINTMENT_STATUS.SCHEDULED
              ) {
                updateAppointmentStatus(a.id, APPOINTMENT_STATUS.IN_CONSULTATION);
              }
              navigate(`/doctor/consultation/${a.patient_id}?appointment=${a.id}`);
            }}
          >
            {a.status === APPOINTMENT_STATUS.COMPLETED ? 'Notes' : 'Consult'}
          </Button>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeader
        title="My Appointments"
        subtitle="Review pending requests, accept or decline bookings, and launch patient consultations."
        breadcrumbs={[
          { label: 'Doctor Portal', to: '/doctor/dashboard' },
          { label: 'Appointments' },
        ]}
      />

      <Card>
        <div className="flex flex-col gap-3 mb-4">
          <Tabs tabs={tabs} activeTab={statusTab} onChange={setStatusTab} />
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <SearchField
              value={search}
              onChange={setSearch}
              placeholder="Search patient, token, ID, or visit reason..."
              className="md:col-span-8"
            />
            <Input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="md:col-span-4"
            />
          </div>
        </div>

        <DataTable
          columns={columns}
          data={filtered}
          emptyIcon={CalendarDays}
          emptyTitle="No appointments found"
          emptyDescription="Adjust filters to view other dates or statuses."
        />
      </Card>
    </div>
  );
}
