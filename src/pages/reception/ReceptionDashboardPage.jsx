import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  Clock,
  CheckCircle2,
  Stethoscope,
  CalendarPlus,
  Eye,
  RefreshCw,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/common/StatCard';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Avatar } from '../../components/common/Avatar';
import { Drawer } from '../../components/common/Drawer';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { DataTable } from '../../components/tables/DataTable';
import { appointmentService, doctorService, patientService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { APPOINTMENT_STATUS } from '../../utils/constants';
import { capitalize, formatDate, formatTime, getTodayISO } from '../../utils/formatters';

export function ReceptionDashboardPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [todayQueue, setTodayQueue] = useState([]);
  const [activeDoctors, setActiveDoctors] = useState([]);
  const [totalPatients, setTotalPatients] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState(null);

  const [search, setSearch] = useState('');
  const [doctorFilter, setDoctorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [detailPatient, setDetailPatient] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const today = getTodayISO();

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError('');
    try {
      const [todayRes, doctorsRes, patientsRes] = await Promise.all([
        appointmentService.getToday(),
        doctorService.list({ is_active: true, page: 1, page_size: 100 }),
        patientService.list({ page: 1, page_size: 1 }),
      ]);
      setTodayQueue(todayRes.items || []);
      setActiveDoctors(doctorsRes.items || []);
      setTotalPatients(patientsRes.total || 0);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(false);
  }, [loadDashboard]);

  const ongoingCount = useMemo(
    () => todayQueue.filter((a) => a.status === APPOINTMENT_STATUS.ONGOING).length,
    [todayQueue]
  );
  const completedCount = useMemo(
    () => todayQueue.filter((a) => a.status === APPOINTMENT_STATUS.COMPLETED).length,
    [todayQueue]
  );

  const filteredQueue = useMemo(() => {
    const q = search.trim().toLowerCase();
    return todayQueue.filter((a) => {
      if (doctorFilter && String(a.doctor_id) !== String(doctorFilter)) return false;
      if (statusFilter && a.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (a.patient_name || '').toLowerCase().includes(q) ||
        (a.appointment_code || '').toLowerCase().includes(q) ||
        (a.doctor_name || '').toLowerCase().includes(q) ||
        String(a.patient_id).includes(q)
      );
    });
  }, [todayQueue, doctorFilter, statusFilter, search]);

  const handleOpenPatientDetails = async (patientId) => {
    setDetailLoading(true);
    setDetailPatient({ loading: true, id: patientId });
    try {
      const p = await patientService.getById(patientId);
      setDetailPatient(p);
    } catch (err) {
      setDetailPatient(null);
      showToast(err.message || 'Unable to load patient details.', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleToggleStatus = async (apt) => {
    const nextStatus =
      apt.status === APPOINTMENT_STATUS.ONGOING
        ? APPOINTMENT_STATUS.COMPLETED
        : APPOINTMENT_STATUS.ONGOING;
    setUpdatingId(apt.id);
    try {
      await appointmentService.updateStatus(apt.id, nextStatus);
      showToast(
        `${apt.patient_name} marked as ${nextStatus === APPOINTMENT_STATUS.COMPLETED ? 'Completed' : 'Ongoing'}.`,
        nextStatus === APPOINTMENT_STATUS.COMPLETED ? 'success' : 'info'
      );
      await loadDashboard(true);
    } catch (err) {
      showToast(err.message || 'Failed to update status.', 'error');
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
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink truncate">{a.patient_name}</p>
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
        <span className="text-xs font-medium text-ink tabular-nums whitespace-nowrap">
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
            onClick={() => handleOpenPatientDetails(a.patient_id)}
          >
            Details
          </Button>
          <Button
            size="xs"
            variant={a.status === APPOINTMENT_STATUS.ONGOING ? 'softTeal' : 'outline'}
            loading={updatingId === a.id}
            disabled={updatingId === a.id}
            onClick={() => handleToggleStatus(a)}
          >
            {a.status === APPOINTMENT_STATUS.ONGOING ? 'Mark Completed' : 'Set Ongoing'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`Daily hospital control panel · ${formatDate(today, 'long')} · ${totalPatients} registered patients`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={RefreshCw}
              loading={refreshing}
              onClick={() => loadDashboard(true)}
            >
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
          className="mb-4 rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-xs text-danger flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <Button size="xs" variant="outline" onClick={() => loadDashboard(false)}>
            Retry
          </Button>
        </div>
      )}

      {/* Four Simple Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard
          title="Today's Total Patients"
          value={todayQueue.length}
          subtitle="All visits scheduled today"
          icon={Users}
          tone="navy"
        />
        <StatCard
          title="Ongoing Patients"
          value={ongoingCount}
          subtitle="Active in queue / consultation"
          icon={Clock}
          tone="teal"
          onClick={() => setStatusFilter(APPOINTMENT_STATUS.ONGOING)}
        />
        <StatCard
          title="Completed Patients"
          value={completedCount}
          subtitle="Consultations finished today"
          icon={CheckCircle2}
          tone="green"
          onClick={() => setStatusFilter(APPOINTMENT_STATUS.COMPLETED)}
        />
        <StatCard
          title="Total Active Doctors"
          value={activeDoctors.length}
          subtitle="Available for appointments"
          icon={Stethoscope}
          tone="navy"
          onClick={() => navigate('/reception/doctors')}
        />
      </div>

      {/* Today's Patient Queue */}
      <Card>
        <CardHeader
          title="Today's Patient Queue"
          subtitle="Search, filter, inspect quick details, or update patient status"
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-4">
          <SearchField
            value={search}
            onChange={setSearch}
            placeholder="Search by patient name, appointment code, or doctor..."
            className="md:col-span-6"
          />
          <Select
            value={doctorFilter}
            onChange={(e) => setDoctorFilter(e.target.value)}
            placeholder="All Doctors"
            options={activeDoctors.map((d) => ({ value: String(d.id), label: d.full_name }))}
            className="md:col-span-3"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            placeholder="All Statuses"
            options={[
              { value: APPOINTMENT_STATUS.ONGOING, label: 'Ongoing' },
              { value: APPOINTMENT_STATUS.COMPLETED, label: 'Completed' },
            ]}
            className="md:col-span-3"
          />
        </div>

        {loading ? (
          <div className="py-12">
            <LoadingIndicator label="Loading today's queue..." />
          </div>
        ) : (
          <DataTable
            columns={columns}
            data={filteredQueue}
            emptyIcon={Clock}
            emptyTitle="No patients found for today"
            emptyDescription="Book an appointment to add a patient to today's queue."
            emptyAction={
              <Button
                size="sm"
                variant="secondary"
                icon={CalendarPlus}
                onClick={() => navigate('/reception/appointments')}
              >
                + Book Appointment
              </Button>
            }
          />
        )}
      </Card>

      {/* Quick Patient Details Drawer */}
      <Drawer
        open={Boolean(detailPatient)}
        onClose={() => setDetailPatient(null)}
        title={detailPatient?.full_name || 'Patient Details'}
        subtitle={detailPatient?.patient_code ? `Patient ID: ${detailPatient.patient_code}` : ''}
        footer={
          detailPatient && !detailPatient.loading && (
            <>
              <Button variant="outline" onClick={() => setDetailPatient(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => navigate(`/reception/patients/${detailPatient.id}`)}
              >
                Open Full Profile
              </Button>
            </>
          )
        }
      >
        {detailLoading || detailPatient?.loading ? (
          <div className="py-8">
            <LoadingIndicator label="Loading patient profile..." />
          </div>
        ) : (
          detailPatient && (
            <div className="space-y-4 text-sm">
              <div className="flex items-center gap-3">
                <Avatar name={detailPatient.full_name} size="lg" />
                <div>
                  <p className="font-medium text-ink">{detailPatient.full_name}</p>
                  <p className="text-xs text-ink-muted capitalize">
                    {detailPatient.age != null ? `${detailPatient.age} yrs` : '—'} ·{' '}
                    {capitalize(detailPatient.gender || '—')}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 rounded-lg border border-line bg-[#F9FAFB] p-3.5 text-xs">
                <div>
                  <p className="text-ink-muted">Mobile</p>
                  <p className="font-medium text-ink tabular-nums mt-0.5">
                    {detailPatient.mobile_number}
                  </p>
                </div>
                <div>
                  <p className="text-ink-muted">Date of Birth</p>
                  <p className="font-medium text-ink mt-0.5">
                    {detailPatient.date_of_birth ? formatDate(detailPatient.date_of_birth) : '—'}
                  </p>
                </div>
                <div className="col-span-2">
                  <p className="text-ink-muted">Address</p>
                  <p className="font-medium text-ink mt-0.5">{detailPatient.address || '—'}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-ink-muted">Emergency Contact</p>
                  <p className="font-medium text-ink mt-0.5">
                    {detailPatient.emergency_contact || '—'}
                  </p>
                </div>
              </div>
            </div>
          )
        )}
      </Drawer>
    </div>
  );
}
