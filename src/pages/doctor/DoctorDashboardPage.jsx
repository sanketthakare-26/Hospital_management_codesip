import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Clock, CheckCircle2, ArrowRight, RefreshCw } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Avatar } from '../../components/common/Avatar';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { DataTable } from '../../components/tables/DataTable';
import { useAuth } from '../../context/AuthContext';
import { appointmentService, doctorService } from '../../services';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { formatDate, formatTime, getTodayISO } from '../../utils/formatters';

export function DoctorDashboardPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [dashboard, setDashboard] = useState(null);
  const [doctorProfile, setDoctorProfile] = useState(null);
  const [todayQueue, setTodayQueue] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const today = getTodayISO();

  const loadData = useCallback(async () => {
    if (!user?.doctor_id) {
      setError('No doctor profile is linked to your account.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const [dashRes, profileRes, queueRes] = await Promise.all([
        doctorService.getDashboard(user.doctor_id),
        doctorService.getById(user.doctor_id),
        appointmentService.getToday(),
      ]);
      setDashboard(dashRes);
      setDoctorProfile(profileRes);
      setTodayQueue(queueRes.items || []);
    } catch (err) {
      setError(err.message || 'Unable to load doctor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user?.doctor_id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sortedQueue = useMemo(() => {
    return [...todayQueue].sort((a, b) => {
      if (a.status === APPOINTMENT_STATUS.ONGOING && b.status !== APPOINTMENT_STATUS.ONGOING) {
        return -1;
      }
      if (b.status === APPOINTMENT_STATUS.ONGOING && a.status !== APPOINTMENT_STATUS.ONGOING) {
        return 1;
      }
      return String(a.appointment_time || '').localeCompare(String(b.appointment_time || ''));
    });
  }, [todayQueue]);

  const columns = [
    {
      key: 'appointment_code',
      label: 'Appointment #',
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
          <span className="text-sm font-medium text-ink">{a.patient_name}</span>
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
      render: (a) => (
        <p className="text-xs text-ink-muted max-w-xs truncate" title={a.reason || ''}>
          {a.reason || '—'}
        </p>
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
        title="Dashboard"
        subtitle={`${doctorProfile?.full_name || user?.full_name} · ${doctorProfile?.department || ''} · ${formatDate(today, 'long')}`}
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" icon={RefreshCw} onClick={loadData}>
              Refresh
            </Button>
            <Button
              variant="outline"
              size="sm"
              iconRight={ArrowRight}
              onClick={() => navigate('/doctor/queue')}
            >
              Today&apos;s Patients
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

      {/* Three Clean Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-5">
        <StatCard
          title="Today's Total Patients"
          value={dashboard?.today_assigned_patients ?? 0}
          subtitle={`${dashboard?.today_total_appointments ?? 0} appointments today`}
          icon={Users}
          tone="navy"
        />
        <StatCard
          title="Ongoing Patients"
          value={dashboard?.today_ongoing_appointments ?? 0}
          subtitle="Waiting or in consultation"
          icon={Clock}
          tone="teal"
          onClick={() => navigate('/doctor/queue')}
        />
        <StatCard
          title="Completed Patients"
          value={dashboard?.today_completed_appointments ?? 0}
          subtitle="Finished today"
          icon={CheckCircle2}
          tone="green"
          onClick={() => navigate('/doctor/patients')}
        />
      </div>

      {/* Today's Patients Table */}
      <Card>
        <CardHeader
          title="Today's Patients"
          subtitle="Open any assigned patient to record diagnosis, vitals, and prescription in one view"
        />
        {loading ? (
          <div className="py-12">
            <LoadingIndicator label="Loading today's patients..." />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={sortedQueue}
            emptyIcon={Clock}
            emptyTitle="No patients assigned today"
            emptyDescription="Appointments booked for you at Reception will appear here automatically."
            onRowClick={(a) => navigate(`/doctor/consultation/${a.id}`)}
          />
        )}
      </Card>
    </div>
  );
}
