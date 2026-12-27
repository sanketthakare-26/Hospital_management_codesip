import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarPlus, Eye, Edit3, Users, Power } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Pagination } from '../../components/common/Pagination';
import { Avatar } from '../../components/common/Avatar';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { Input } from '../../components/forms/Input';
import { DataTable } from '../../components/tables/DataTable';
import { patientService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { GENDERS } from '../../utils/constants';
import { capitalize, formatDate } from '../../utils/formatters';

export function PatientsDirectoryPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [patients, setPatients] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editingPatient, setEditingPatient] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editError, setEditError] = useState('');

  const debouncedSearch = useDebounce(search, 250);

  const loadPatients = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        page_size: pageSize,
        search: debouncedSearch.trim() || undefined,
        gender: genderFilter || undefined,
      };
      if (statusFilter === 'active') params.is_active = true;
      if (statusFilter === 'inactive') params.is_active = false;

      const res = await patientService.list(params);
      setPatients(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 0);
    } catch (err) {
      setError(err.message || 'Unable to load patients.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, genderFilter, statusFilter]);

  useEffect(() => {
    loadPatients();
  }, [loadPatients]);

  const openEdit = (p) => {
    setEditingPatient(p);
    setEditError('');
    setEditForm({
      full_name: p.full_name || '',
      date_of_birth: p.date_of_birth || '',
      age: p.age != null ? String(p.age) : '',
      gender: p.gender || 'male',
      mobile_number: p.mobile_number || '',
      address: p.address || '',
      emergency_contact: p.emergency_contact || '',
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!editForm.full_name?.trim() || !editForm.mobile_number?.trim()) {
      setEditError('Full name and mobile number are required.');
      return;
    }

    setSaving(true);
    setEditError('');
    const payload = {
      full_name: editForm.full_name.trim(),
      mobile_number: editForm.mobile_number.trim(),
      gender: editForm.gender || null,
      address: editForm.address.trim() || null,
      emergency_contact: editForm.emergency_contact.trim() || null,
      date_of_birth: editForm.date_of_birth || null,
      age: !editForm.date_of_birth && editForm.age !== '' ? Number(editForm.age) : null,
    };

    try {
      await patientService.update(editingPatient.id, payload);
      setEditingPatient(null);
      showToast('Patient record updated.', 'success');
      await loadPatients();
    } catch (err) {
      setEditError(err.message || 'Unable to update patient.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (p) => {
    setTogglingId(p.id);
    try {
      const updated = await patientService.setStatus(p.id, !p.is_active);
      showToast(
        `${updated.full_name} is now ${updated.is_active ? 'Active' : 'Inactive'}.`,
        'info'
      );
      await loadPatients();
    } catch (err) {
      showToast(err.message || 'Unable to update patient status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const columns = [
    {
      key: 'patient_code',
      label: 'Patient ID',
      sortable: true,
      render: (p) => (
        <span className="text-xs font-medium text-ink-muted tabular-nums whitespace-nowrap">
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
      label: 'Age',
      sortable: true,
      sortValue: (p) => (typeof p.age === 'number' ? p.age : -1),
      render: (p) => (
        <span className="text-xs text-ink tabular-nums">
          {typeof p.age === 'number' ? `${p.age} yrs` : '—'}
        </span>
      ),
    },
    {
      key: 'gender',
      label: 'Gender',
      render: (p) => (
        <span className="text-xs text-ink capitalize">{capitalize(p.gender || '—')}</span>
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
        <span className="text-xs text-ink-muted tabular-nums">
          {formatDate(p.created_at)}
        </span>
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
        <div
          className="inline-flex items-center gap-1"
          onClick={(e) => e.stopPropagation()}
        >
          <Button
            size="xs"
            variant="ghost"
            icon={Eye}
            onClick={() => navigate(`/reception/patients/${p.id}`)}
          >
            View
          </Button>
          <Button size="xs" variant="ghost" icon={Edit3} onClick={() => openEdit(p)}>
            Edit
          </Button>
          <Button
            size="xs"
            variant="ghost"
            icon={Power}
            loading={togglingId === p.id}
            disabled={togglingId === p.id}
            className={p.is_active ? 'text-danger hover:bg-danger-soft' : 'text-success hover:bg-success-soft'}
            onClick={() => handleToggleStatus(p)}
          >
            {p.is_active ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ];

  const startIndex = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, total);

  return (
    <div>
      <PageHeader
        title="Patient List"
        subtitle={`${total} centralized patient records stored in MySQL.`}
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Patient List' },
        ]}
        actions={
          <Button
            variant="secondary"
            size="sm"
            icon={CalendarPlus}
            onClick={() => navigate('/reception/appointments')}
          >
            + Book Appointment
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
            onChange={(val) => {
              setSearch(val);
              setPage(1);
            }}
            placeholder="Search by Patient ID, name, or mobile..."
            className="md:col-span-6"
          />
          <Select
            value={genderFilter}
            onChange={(e) => {
              setGenderFilter(e.target.value);
              setPage(1);
            }}
            placeholder="All Genders"
            options={GENDERS}
            className="md:col-span-3"
          />
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            placeholder="All Statuses"
            options={[
              { value: 'active', label: 'Active' },
              { value: 'inactive', label: 'Inactive' },
            ]}
            className="md:col-span-3"
          />
        </div>

        {loading ? (
          <div className="py-12">
            <LoadingIndicator label="Loading patients..." />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={patients}
              emptyIcon={Users}
              emptyTitle="No matching patients"
              emptyDescription="Register a patient via Appointments & Registration."
              onRowClick={(p) => navigate(`/reception/patients/${p.id}`)}
            />

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={total}
              startIndex={startIndex}
              endIndex={endIndex}
              onPageChange={setPage}
            />
          </>
        )}
      </Card>

      <Modal
        open={Boolean(editingPatient)}
        onClose={() => !saving && setEditingPatient(null)}
        title="Edit Patient Information"
        subtitle={editingPatient ? `Patient ID: ${editingPatient.patient_code}` : ''}
        size="lg"
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setEditingPatient(null)}>
              Cancel
            </Button>
            <Button variant="primary" loading={saving} disabled={saving} onClick={handleSaveEdit}>
              Save Changes
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveEdit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {editError && (
            <div className="sm:col-span-2 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2 text-xs text-danger">
              {editError}
            </div>
          )}
          <Input
            label="Full Name"
            required
            value={editForm.full_name || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, full_name: e.target.value }))}
          />
          <Input
            label="Mobile Number"
            required
            value={editForm.mobile_number || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, mobile_number: e.target.value }))}
          />
          <Input
            label="Date of Birth"
            type="date"
            value={editForm.date_of_birth || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, date_of_birth: e.target.value }))}
          />
          <Select
            label="Gender"
            options={GENDERS}
            value={editForm.gender || 'male'}
            onChange={(e) => setEditForm((p) => ({ ...p, gender: e.target.value }))}
          />
          <Input
            label="Address"
            className="sm:col-span-2"
            value={editForm.address || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, address: e.target.value }))}
          />
          <Input
            label="Emergency Contact"
            className="sm:col-span-2"
            value={editForm.emergency_contact || ''}
            onChange={(e) =>
              setEditForm((p) => ({ ...p, emergency_contact: e.target.value }))
            }
          />
        </form>
      </Modal>
    </div>
  );
}
