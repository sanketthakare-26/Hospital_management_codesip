import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, Users } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Avatar } from '../../components/common/Avatar';
import { Pagination } from '../../components/common/Pagination';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { SearchField } from '../../components/forms/SearchField';
import { DataTable } from '../../components/tables/DataTable';
import { patientService } from '../../services';
import { useDebounce } from '../../hooks/useDebounce';
import { capitalize, formatDate } from '../../utils/formatters';

export function DoctorPatientsPage() {
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await patientService.list({
        page,
        page_size: pageSize,
        search: debouncedSearch.trim() || undefined,
      });
      setPatients(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 0);
    } catch (err) {
      setError(err.message || 'Unable to load assigned patients.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const columns = [
    {
      key: 'patient_code',
      label: 'Patient ID',
      sortable: true,
      render: (p) => (
        <span className="text-xs font-medium text-ink-muted tabular-nums">
          {p.patient_code}
        </span>
      ),
    },
    {
      key: 'full_name',
      label: 'Patient Name',
      sortable: true,
      render: (p) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={p.full_name} size="sm" />
          <span className="text-sm font-medium text-ink">{p.full_name}</span>
        </div>
      ),
    },
    {
      key: 'age',
      label: 'Age / Gender',
      render: (p) => (
        <span className="text-xs text-ink capitalize tabular-nums">
          {p.age != null ? `${p.age} yrs` : '—'} · {capitalize(p.gender || '—')}
        </span>
      ),
    },
    {
      key: 'mobile_number',
      label: 'Mobile Number',
      render: (p) => <span className="text-xs text-ink tabular-nums">{p.mobile_number}</span>,
    },
    {
      key: 'created_at',
      label: 'Registered',
      sortable: true,
      render: (p) => (
        <span className="text-xs text-ink-muted tabular-nums">{formatDate(p.created_at)}</span>
      ),
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (p) => <StatusBadge status={p.is_active ? 'active' : 'inactive'} />,
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (p) => (
        <Button
          size="xs"
          variant="outline"
          icon={History}
          onClick={() => navigate(`/doctor/patients/${p.id}/history`)}
        >
          View History
        </Button>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        title="Patient History"
        subtitle="Patients assigned to your account with chronological consultations, vitals, and prescriptions."
        breadcrumbs={[
          { label: 'Doctor', to: '/doctor/dashboard' },
          { label: 'Patient History' },
        ]}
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
        <div className="mb-4 max-w-md">
          <SearchField
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by Patient ID, name, or mobile..."
          />
        </div>

        {loading ? (
          <div className="py-12">
            <LoadingIndicator label="Loading patient history..." />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={patients}
              emptyIcon={Users}
              emptyTitle="No patient records yet"
              emptyDescription="Patients assigned to your appointments will appear here."
              onRowClick={(p) => navigate(`/doctor/patients/${p.id}/history`)}
            />
            {totalPages > 1 && (
              <Pagination
                page={page}
                totalPages={totalPages}
                totalItems={total}
                startIndex={(page - 1) * pageSize + 1}
                endIndex={Math.min(page * pageSize, total)}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>
    </div>
  );
}
