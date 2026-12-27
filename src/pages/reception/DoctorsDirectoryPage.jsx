import { useCallback, useEffect, useState } from 'react';
import {
  Plus,
  Edit3,
  Eye,
  Phone,
  Mail,
  Stethoscope,
  Power,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Avatar } from '../../components/common/Avatar';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { Pagination } from '../../components/common/Pagination';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { Input } from '../../components/forms/Input';
import { DataTable } from '../../components/tables/DataTable';
import { doctorService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { DEPARTMENTS, DOCTOR_AVAILABILITY } from '../../utils/constants';
import { formatCurrency } from '../../utils/formatters';

const EMPTY_DOC = {
  full_name: '',
  specialization: '',
  department: DEPARTMENTS[0],
  mobile_number: '',
  email: '',
  consultation_fee: '500',
  availability: DOCTOR_AVAILABILITY.AVAILABLE,
};

export function DoctorsDirectoryPage() {
  const { showToast } = useToast();

  const [doctors, setDoctors] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDoc, setEditingDoc] = useState(null);
  const [detailDoc, setDetailDoc] = useState(null);
  const [form, setForm] = useState(EMPTY_DOC);
  const [formError, setFormError] = useState('');

  const debouncedSearch = useDebounce(search, 250);

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        page,
        page_size: pageSize,
        search: debouncedSearch.trim() || undefined,
      };
      if (statusFilter === 'active') params.is_active = true;
      if (statusFilter === 'inactive') params.is_active = false;

      const res = await doctorService.list(params);
      setDoctors(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.total_pages || 0);
    } catch (err) {
      setError(err.message || 'Unable to load doctors.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter]);

  useEffect(() => {
    loadDoctors();
  }, [loadDoctors]);

  const openAdd = () => {
    setEditingDoc(null);
    setForm(EMPTY_DOC);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (doc) => {
    setEditingDoc(doc);
    setForm({
      full_name: doc.full_name || '',
      specialization: doc.specialization || '',
      department: doc.department || DEPARTMENTS[0],
      mobile_number: doc.mobile_number || '',
      email: doc.email || '',
      consultation_fee: String(doc.consultation_fee ?? '0'),
      availability: doc.availability || DOCTOR_AVAILABILITY.AVAILABLE,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleOpenDetail = async (doc) => {
    setDetailDoc(doc);
    try {
      const full = await doctorService.getById(doc.id);
      setDetailDoc(full);
    } catch {
      // Keep basic row details visible
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (saving) return;
    if (!form.full_name.trim() || !form.specialization.trim() || !form.mobile_number.trim()) {
      setFormError('Full name, specialization, and mobile number are required.');
      return;
    }

    setSaving(true);
    setFormError('');
    const payload = {
      full_name: form.full_name.trim(),
      specialization: form.specialization.trim(),
      department: form.department,
      mobile_number: form.mobile_number.trim(),
      email: form.email.trim() || null,
      consultation_fee: Number(form.consultation_fee || 0).toFixed(2),
      availability: form.availability,
    };

    try {
      if (editingDoc) {
        const updated = await doctorService.update(editingDoc.id, payload);
        showToast(`${updated.full_name} updated.`, 'success');
      } else {
        const created = await doctorService.create(payload);
        showToast(
          `${created.full_name} (${created.doctor_code}) added and available in booking.`,
          'success'
        );
      }
      setModalOpen(false);
      await loadDoctors();
    } catch (err) {
      setFormError(err.message || 'Unable to save doctor.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (doc) => {
    setTogglingId(doc.id);
    try {
      const updated = await doctorService.setStatus(doc.id, !doc.is_active);
      showToast(
        `${updated.full_name} is now ${updated.is_active ? 'Active' : 'Inactive'}.`,
        'info'
      );
      await loadDoctors();
    } catch (err) {
      showToast(err.message || 'Failed to update doctor status.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const columns = [
    {
      key: 'full_name',
      label: 'Doctor',
      sortable: true,
      render: (d) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={d.full_name} size="sm" />
          <div>
            <p className="text-sm font-medium text-ink">{d.full_name}</p>
            <p className="text-[11px] text-ink-muted">
              {d.doctor_code} · {d.specialization}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'department',
      label: 'Department',
      sortable: true,
      render: (d) => <span className="text-xs text-ink">{d.department}</span>,
    },
    {
      key: 'mobile_number',
      label: 'Contact',
      render: (d) => (
        <div className="text-xs">
          <p className="text-ink tabular-nums">{d.mobile_number || '—'}</p>
          <p className="text-ink-muted truncate max-w-[180px]">{d.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'consultation_fee',
      label: 'Fee',
      sortable: true,
      align: 'right',
      render: (d) => (
        <span className="text-sm font-medium text-ink tabular-nums">
          {formatCurrency(d.consultation_fee, 'INR')}
        </span>
      ),
    },
    {
      key: 'availability',
      label: 'Availability',
      render: (d) => <StatusBadge status={d.availability || 'available'} />,
    },
    {
      key: 'is_active',
      label: 'Status',
      render: (d) => <StatusBadge status={d.is_active ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (d) => (
        <div className="inline-flex items-center gap-1">
          <Button size="xs" variant="ghost" icon={Eye} onClick={() => handleOpenDetail(d)}>
            Details
          </Button>
          <Button size="xs" variant="ghost" icon={Edit3} onClick={() => openEdit(d)}>
            Edit
          </Button>
          <Button
            size="xs"
            variant="ghost"
            icon={Power}
            loading={togglingId === d.id}
            disabled={togglingId === d.id}
            className={
              d.is_active
                ? 'text-danger hover:bg-danger-soft'
                : 'text-success hover:bg-success-soft'
            }
            onClick={() => handleToggle(d)}
          >
            {d.is_active ? 'Deactivate' : 'Activate'}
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
        title="Manage Doctors"
        subtitle="Add, edit, activate, or deactivate doctors. Login accounts are managed separately on the backend."
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Manage Doctors' },
        ]}
        actions={
          <Button variant="secondary" size="sm" icon={Plus} onClick={openAdd}>
            Add Doctor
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
            placeholder="Search doctor code, name, specialization, or department..."
            className="md:col-span-8"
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
            className="md:col-span-4"
          />
        </div>

        {loading ? (
          <div className="py-12">
            <LoadingIndicator label="Loading doctors..." />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              data={doctors}
              emptyIcon={Stethoscope}
              emptyTitle="No doctors found"
              emptyDescription="Click Add Doctor to register a physician in SmartCare."
            />
            {totalPages > 1 && (
              <Pagination
                page={page}
                totalPages={totalPages}
                totalItems={total}
                startIndex={startIndex}
                endIndex={endIndex}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      {/* Add / Edit Doctor Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingDoc ? 'Edit Doctor' : 'Add Doctor'}
        subtitle={
          editingDoc
            ? `Doctor Code: ${editingDoc.doctor_code}`
            : 'A unique Doctor Code is generated automatically. Active doctors appear in booking.'
        }
        size="lg"
        footer={
          <>
            <Button variant="outline" disabled={saving} onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="secondary" icon={Plus} loading={saving} disabled={saving} onClick={handleSave}>
              {editingDoc ? 'Save Changes' : 'Add Doctor'}
            </Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {formError && (
            <div className="sm:col-span-2 rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2 text-xs text-danger">
              {formError}
            </div>
          )}
          <Input
            label="Full Name"
            required
            placeholder="e.g., Dr. Rohan Kulkarni"
            value={form.full_name}
            onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
          />
          <Input
            label="Specialization"
            required
            placeholder="e.g., Pediatrics"
            value={form.specialization}
            onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))}
          />
          <Select
            label="Department"
            options={DEPARTMENTS}
            value={form.department}
            onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
          />
          <Input
            label="Consultation Fee (INR)"
            type="number"
            min="0"
            step="0.01"
            value={form.consultation_fee}
            onChange={(e) =>
              setForm((p) => ({ ...p, consultation_fee: e.target.value }))
            }
            inputClassName="tabular-nums"
          />
          <Input
            label="Mobile Number"
            required
            placeholder="+919800000000"
            value={form.mobile_number}
            onChange={(e) => setForm((p) => ({ ...p, mobile_number: e.target.value }))}
          />
          <Input
            label="Email (Optional)"
            type="email"
            placeholder="doctor.name@smartcare.com"
            value={form.email}
            onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
          />
          <Select
            label="Availability"
            className="sm:col-span-2"
            options={[
              { value: DOCTOR_AVAILABILITY.AVAILABLE, label: 'Available' },
              { value: DOCTOR_AVAILABILITY.IN_SESSION, label: 'In Session' },
              { value: DOCTOR_AVAILABILITY.ON_BREAK, label: 'On Break' },
              { value: DOCTOR_AVAILABILITY.OFF_DUTY, label: 'Off Duty' },
            ]}
            value={form.availability}
            onChange={(e) => setForm((p) => ({ ...p, availability: e.target.value }))}
          />
        </form>
      </Modal>

      {/* View Doctor Details Modal */}
      <Modal
        open={Boolean(detailDoc)}
        onClose={() => setDetailDoc(null)}
        title={detailDoc?.full_name || ''}
        subtitle={
          detailDoc
            ? `${detailDoc.doctor_code} · ${detailDoc.specialization} · ${detailDoc.department}`
            : ''
        }
        size="sm"
        footer={
          detailDoc && (
            <>
              <Button variant="outline" onClick={() => setDetailDoc(null)}>
                Close
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const doc = detailDoc;
                  setDetailDoc(null);
                  openEdit(doc);
                }}
              >
                Edit Doctor
              </Button>
            </>
          )
        }
      >
        {detailDoc && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Status</span>
              <StatusBadge status={detailDoc.is_active ? 'active' : 'inactive'} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Availability</span>
              <StatusBadge status={detailDoc.availability} />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Consultation Fee</span>
              <span className="font-medium text-ink tabular-nums">
                {formatCurrency(detailDoc.consultation_fee, 'INR')}
              </span>
            </div>
            {typeof detailDoc.total_appointments === 'number' && (
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Total Appointments</span>
                <span className="font-medium text-ink tabular-nums">
                  {detailDoc.total_appointments}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-ink-muted">Login Account</span>
              <span className="font-medium text-ink">
                {detailDoc.has_login_account ? 'Linked' : 'Not linked'}
              </span>
            </div>
            <div className="flex items-center gap-2 pt-2 border-t border-line text-ink">
              <Phone className="h-3.5 w-3.5 text-teal-600" />
              <span className="tabular-nums">{detailDoc.mobile_number || '—'}</span>
            </div>
            <div className="flex items-center gap-2 text-ink">
              <Mail className="h-3.5 w-3.5 text-teal-600" />
              <span>{detailDoc.email || '—'}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
