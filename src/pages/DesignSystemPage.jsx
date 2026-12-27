import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  ArrowLeft,
  Plus,
  Download,
  MoreHorizontal,
  Edit3,
  Trash2,
  Eye,
  Inbox,
  CheckCircle2,
} from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { Card, CardHeader } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { Avatar } from '../components/common/Avatar';
import { Dropdown } from '../components/common/Dropdown';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { EmptyState } from '../components/common/EmptyState';
import { LoadingIndicator } from '../components/common/LoadingIndicator';
import { StatCard } from '../components/common/StatCard';
import { Input } from '../components/forms/Input';
import { Select } from '../components/forms/Select';
import { Textarea } from '../components/forms/Textarea';
import { SearchField } from '../components/forms/SearchField';
import { DataTable } from '../components/tables/DataTable';
import { useToast } from '../context/ToastContext';

const COLOR_TOKENS = [
  { name: 'Primary Navy', hex: '#142C45', className: 'bg-navy-900' },
  { name: 'Secondary Navy', hex: '#203B57', className: 'bg-navy-800' },
  { name: 'Teal Accent', hex: '#147D83', className: 'bg-teal-600' },
  { name: 'Light Teal', hex: '#E8F4F3', className: 'bg-teal-50 border border-line' },
  { name: 'Page Background', hex: '#F4F7FA', className: 'bg-page border border-line' },
  { name: 'Card Surface', hex: '#FFFFFF', className: 'bg-surface border border-line' },
  { name: 'Primary Text', hex: '#1D2939', className: 'bg-ink' },
  { name: 'Secondary Text', hex: '#667085', className: 'bg-ink-muted' },
  { name: 'Border', hex: '#E4E9EF', className: 'bg-line' },
  { name: 'Success', hex: '#16845B', className: 'bg-success' },
  { name: 'Warning', hex: '#C58B32', className: 'bg-warning' },
  { name: 'Danger', hex: '#D65353', className: 'bg-danger' },
];

const SAMPLE_ROWS = [
  {
    id: '1',
    mrn: 'SC-2026-1001',
    patient: 'Aarav Patel',
    department: 'Cardiology',
    physician: 'Dr. Arjun Mehta',
    slot: '09:30 AM',
    status: 'waiting',
    fee: '₹1,200',
  },
  {
    id: '2',
    mrn: 'SC-2026-1002',
    patient: 'Ananya Desai',
    department: 'General Medicine',
    physician: 'Dr. Elena Carter',
    slot: '10:00 AM',
    status: 'completed',
    fee: '₹800',
  },
  {
    id: '3',
    mrn: 'SC-2026-1003',
    patient: 'Daniel Brooks',
    department: 'Cardiology',
    physician: 'Dr. Arjun Mehta',
    slot: '10:30 AM',
    status: 'in_consultation',
    fee: '₹1,200',
  },
];

export function DesignSystemPage() {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [dept, setDept] = useState('Cardiology');
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const filteredRows = SAMPLE_ROWS.filter((row) =>
    `${row.patient} ${row.mrn} ${row.department}`
      .toLowerCase()
      .includes(search.trim().toLowerCase())
  );

  const columns = [
    { key: 'mrn', label: 'MRN', sortable: true, className: 'font-medium tabular-nums text-ink-muted' },
    {
      key: 'patient',
      label: 'Patient',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2.5">
          <Avatar name={r.patient} size="sm" />
          <span className="font-medium text-ink">{r.patient}</span>
        </div>
      ),
    },
    { key: 'department', label: 'Department', sortable: true },
    { key: 'physician', label: 'Attending Physician' },
    { key: 'slot', label: 'Slot', className: 'tabular-nums text-ink-muted' },
    {
      key: 'status',
      label: 'Status',
      render: (r) => {
        const tone =
          r.status === 'completed'
            ? 'success'
            : r.status === 'waiting'
              ? 'warning'
              : 'teal';
        const label =
          r.status === 'completed'
            ? 'Completed'
            : r.status === 'waiting'
              ? 'Waiting'
              : 'In Consultation';
        return <Badge tone={tone} dot>{label}</Badge>;
      },
    },
    { key: 'fee', label: 'Fee', align: 'right', className: 'tabular-nums font-medium' },
  ];

  return (
    <div className="min-h-screen bg-page">
      <header className="sticky top-0 z-20 h-14 bg-surface border-b border-line px-4 sm:px-6 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="h-7 w-7 rounded-lg bg-navy-900 flex items-center justify-center">
            <ShieldCheck className="h-4 w-4 text-white" strokeWidth={1.85} />
          </div>
          <span className="text-sm font-medium text-ink">SmartCare</span>
          <span className="text-line">/</span>
          <span className="text-xs text-ink-muted">Design Foundation</span>
        </div>
        <Link to="/login">
          <Button variant="outline" size="xs" icon={ArrowLeft}>
            Back to Sign In
          </Button>
        </Link>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7 space-y-6">
        <PageHeader
          title="Design System & Component Foundation"
          subtitle="Official SmartCare clinical SaaS color tokens, typography scale, and reusable UI primitives."
          breadcrumbs={[
            { label: 'SmartCare', to: '/login' },
            { label: 'Foundation' },
            { label: 'Design System' },
          ]}
          actions={
            <>
              <Button variant="outline" icon={Download} onClick={() => showToast('Export action triggered.', 'info')}>
                Export
              </Button>
              <Button variant="primary" icon={Plus} onClick={() => setModalOpen(true)}>
                Open Modal
              </Button>
            </>
          }
        />

        {/* Color Tokens */}
        <Card>
          <CardHeader
            title="Color Token System"
            subtitle="Consistent palette across all clinical, reception, and administrative views"
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {COLOR_TOKENS.map((t) => (
              <div key={t.name} className="rounded-lg border border-line overflow-hidden bg-surface">
                <div className={`h-14 ${t.className}`} />
                <div className="p-2.5">
                  <p className="text-xs font-medium text-ink truncate">{t.name}</p>
                  <p className="text-[11px] text-ink-muted tabular-nums">{t.hex}</p>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Typography & Compact Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-6">
            <CardHeader title="Typography Scale (Inter)" subtitle="Medium headings, calm body density" />
            <div className="space-y-3 divide-y divide-line">
              <div className="pt-1">
                <p className="text-[22px] font-medium text-ink tracking-tight">Page Title — 22px Medium</p>
                <p className="text-[11px] text-ink-muted">Used for primary page headers</p>
              </div>
              <div className="pt-3">
                <p className="text-base font-medium text-ink">Section Heading — 16px Medium</p>
                <p className="text-[11px] text-ink-muted">Used inside cards and modals</p>
              </div>
              <div className="pt-3">
                <p className="text-sm text-ink leading-relaxed">
                  Body Copy — 14px Regular. Comfortable line height for reading clinical notes,
                  appointment reasons, and patient records.
                </p>
              </div>
              <div className="pt-3">
                <p className="text-xs text-ink-muted">Metadata / Helper — 12px · Tabular numbers: 09:30 · ₹1,200.00</p>
              </div>
            </div>
          </Card>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <StatCard title="Scheduled Today" value="24" subtitle="3 urgent priority" tone="navy" icon={CheckCircle2} />
            <StatCard title="Waiting Queue" value="6" subtitle="Avg wait 14 min" tone="amber" />
            <StatCard title="Active Consults" value="3" subtitle="Across 6 rooms" tone="teal" />
            <StatCard title="Collected" value="₹18,450" subtitle="INR (₹)" tone="green" />
          </div>
        </div>

        {/* Buttons, Badges, Avatars, Dropdown */}
        <Card>
          <CardHeader title="Buttons, Badges & Controls" subtitle="Restrained radii (8px), subtle hover states, accessible focus rings" />
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Teal Accent</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="soft">Soft Navy</Button>
              <Button variant="softTeal">Soft Teal</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button variant="primary" loading>Saving</Button>
              <Button variant="dangerOutline" onClick={() => setConfirmOpen(true)}>Confirm Dialog</Button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-line">
              <Badge tone="neutral">Neutral</Badge>
              <Badge tone="navy" dot>Scheduled</Badge>
              <Badge tone="teal" dot>In Consultation</Badge>
              <Badge tone="success" dot>Completed</Badge>
              <Badge tone="warning" dot>Waiting</Badge>
              <Badge tone="danger" dot>Urgent</Badge>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-line">
              <div className="flex items-center gap-2.5">
                <Avatar name="Priya Nair" size="sm" />
                <Avatar name="Dr. Arjun Mehta" size="md" />
                <Avatar name="Dr. Elena Carter" size="lg" />
                <Avatar name="Smart Care" size="md" shape="square" />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" variant="outline" onClick={() => showToast('Record saved successfully.', 'success')}>
                  Success Toast
                </Button>
                <Button size="sm" variant="outline" onClick={() => showToast('Review allergy alert before prescribing.', 'warning')}>
                  Warning Toast
                </Button>
                <Button size="sm" variant="outline" onClick={() => showToast('Unable to reach server.', 'error')}>
                  Error Toast
                </Button>
                <Dropdown
                  label="More Actions"
                  items={[
                    { label: 'View Record', icon: Eye, onClick: () => showToast('Viewing record', 'info') },
                    { label: 'Edit Profile', icon: Edit3, onClick: () => showToast('Editing profile', 'info') },
                    { divider: true },
                    { label: 'Archive', icon: Trash2, danger: true, onClick: () => setConfirmOpen(true) },
                  ]}
                />
                <Dropdown
                  trigger={
                    <button
                      type="button"
                      className="p-2 rounded-lg border border-line bg-surface text-ink-muted hover:text-ink hover:bg-[#F9FAFB]"
                      aria-label="Open row actions"
                    >
                      <MoreHorizontal className="h-4 w-4" />
                    </button>
                  }
                  items={[
                    { label: 'Inspect Details', onClick: () => setModalOpen(true) },
                    { label: 'Delete Item', danger: true, onClick: () => setConfirmOpen(true) },
                  ]}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* Form Controls */}
        <Card>
          <CardHeader title="Form Controls" subtitle="Clean 1px #E4E9EF borders, consistent 8px radius, teal focus indicators" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Input label="Patient Name" placeholder="e.g., Aarav Patel" required />
            <Select
              label="Department"
              value={dept}
              onChange={(e) => setDept(e.target.value)}
              options={['Cardiology', 'General Medicine', 'Pediatrics', 'Orthopedics']}
            />
            <Input label="Phone (Error State)" defaultValue="123" error="Enter a valid phone number." />
            <div className="flex flex-col justify-end">
              <label className="block text-xs font-medium text-ink mb-1.5">Search Field</label>
              <SearchField value={search} onChange={setSearch} placeholder="Filter table..." shortcut="⌘K" />
            </div>
            <Textarea
              label="Clinical Notes"
              rows={2}
              className="md:col-span-2 lg:col-span-4"
              placeholder="Enter examination observations or intake remarks..."
              hint="Visible to attending physicians inside the consultation room."
            />
          </div>
        </Card>

        {/* Sortable Data Table */}
        <Card>
          <CardHeader
            title="Clinical DataTable"
            subtitle="Click MRN, Patient, or Department headers to sort"
            action={
              <SearchField
                value={search}
                onChange={setSearch}
                placeholder="Search sample rows..."
                className="w-60"
              />
            }
          />
          <DataTable
            columns={columns}
            data={filteredRows}
            emptyIcon={Inbox}
            emptyTitle="No matching records"
            emptyDescription="Clear the search field to display sample patients."
          />
        </Card>

        {/* Loading & Empty States */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card>
            <CardHeader title="Loading Indicators" subtitle="Inline, panel, and skeleton variants" />
            <div className="space-y-4">
              <LoadingIndicator label="Syncing queue status..." />
              <div className="border-t border-line pt-4">
                <LoadingIndicator variant="skeleton" />
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="Empty State" subtitle="Used when lists or filters return zero records" />
            <EmptyState
              icon={Inbox}
              title="No pending prescriptions"
              description="Issued prescriptions will appear in this archive automatically."
              action={<Button size="sm" variant="outline" onClick={() => showToast('Refreshed queue.', 'info')}>Refresh</Button>}
            />
          </Card>
        </div>
      </main>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Sample Clinical Modal"
        subtitle="Consistent dividers, restrained shadow, keyboard Escape close"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button
              variant="secondary"
              onClick={() => {
                setModalOpen(false);
                showToast('Modal action confirmed.', 'success');
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted leading-relaxed">
          SmartCare modals keep headers and footers clearly separated with subtle{' '}
          <code className="text-ink font-medium">#E4E9EF</code> borders so critical
          forms and confirmations remain easy to scan.
        </p>
      </Modal>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => showToast('Action confirmed.', 'info')}
        title="Confirm Action"
        message="Are you sure you want to proceed with this action?"
        confirmLabel="Yes, Continue"
      />
    </div>
  );
}
