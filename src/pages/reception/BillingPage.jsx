import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Printer,
  ReceiptText,
  Wallet,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Search,
  Check,
  AlertCircle,
  Eye,
  Edit3,
  CreditCard,
  Loader2,
} from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { StatCard } from '../../components/common/StatCard';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Modal } from '../../components/common/Modal';
import { Tabs } from '../../components/common/Tabs';
import { Pagination } from '../../components/common/Pagination';
import { LoadingIndicator } from '../../components/common/LoadingIndicator';
import { SearchField } from '../../components/forms/SearchField';
import { Select } from '../../components/forms/Select';
import { Input } from '../../components/forms/Input';
import { DataTable } from '../../components/tables/DataTable';
import { appointmentService, billingService, patientService } from '../../services';
import { useToast } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import {
  DEFAULT_TAX_RATE,
  INVOICE_STATUS,
  PAYMENT_METHODS,
} from '../../utils/constants';
import { formatCurrency, formatDate, formatTime } from '../../utils/formatters';

function formatINR(amount) {
  return formatCurrency(amount, 'INR');
}

function InvoiceDocument({ invoice }) {
  const b = invoice.charge_breakdown || {
    consultation_charge: invoice.consultation_charge,
    additional_charges: invoice.additional_charges,
    subtotal: Number(invoice.consultation_charge || 0) + Number(invoice.additional_charges || 0),
    discount: invoice.discount,
    tax_amount: invoice.tax,
    total_amount: invoice.total_amount,
  };

  return (
    <div className="print-area space-y-5 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-lg bg-navy-900 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-5 w-5 text-white" strokeWidth={1.85} />
          </div>
          <div>
            <p className="text-base font-medium text-ink tracking-tight">SmartCare Hospital</p>
            <p className="text-xs text-ink-muted">Outpatient Billing &amp; Administration</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-sm font-medium text-ink tabular-nums">{invoice.invoice_number}</p>
          <p className="text-xs text-ink-muted tabular-nums">
            Issued: {formatDate(invoice.created_at)}
          </p>
          <div className="mt-1.5 flex justify-end">
            <StatusBadge status={invoice.payment_status} />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-lg border border-line bg-[#F9FAFB] p-3.5 text-xs">
        <div className="space-y-0.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Billed To (Patient)
          </p>
          <p className="text-sm font-medium text-ink">{invoice.patient?.full_name || '—'}</p>
          <p className="text-ink-muted tabular-nums">
            ID: {invoice.patient?.patient_code || '—'}
          </p>
          {invoice.appointment && (
            <p className="text-ink-muted tabular-nums">
              Visit: {invoice.appointment.appointment_code} ·{' '}
              {formatDate(invoice.appointment.appointment_date)}
            </p>
          )}
        </div>
        <div className="space-y-0.5">
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Attending Physician
          </p>
          <p className="text-sm font-medium text-ink">{invoice.doctor?.full_name || '—'}</p>
          <p className="text-ink-muted">{invoice.doctor?.department || ''}</p>
        </div>
      </div>

      <div className="border border-line rounded-lg overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-[#F9FAFB] border-b border-line text-[11px] font-medium uppercase tracking-wider text-ink-muted">
            <tr>
              <th className="py-2.5 px-3 text-left">Description</th>
              <th className="py-2.5 px-3 text-right">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            <tr>
              <td className="py-2.5 px-3 text-ink">Consultation Charge</td>
              <td className="py-2.5 px-3 text-right font-medium text-ink tabular-nums">
                {formatINR(b.consultation_charge)}
              </td>
            </tr>
            {Number(b.additional_charges) > 0 && (
              <tr>
                <td className="py-2.5 px-3 text-ink">Additional Charges</td>
                <td className="py-2.5 px-3 text-right font-medium text-ink tabular-nums">
                  {formatINR(b.additional_charges)}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
        <div className="rounded-lg border border-line bg-[#F9FAFB] p-3 text-xs space-y-1">
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Payment Summary
          </p>
          <p className="text-ink">
            Status: <span className="font-medium">{invoice.payment_status}</span>
          </p>
          <p className="text-ink-muted tabular-nums">
            Paid: <strong className="text-success">{formatINR(invoice.paid_amount)}</strong>
          </p>
          <p className="text-ink-muted tabular-nums">
            Outstanding:{' '}
            <strong className="text-ink">{formatINR(invoice.outstanding_balance)}</strong>
          </p>
        </div>

        <div className="space-y-1.5 text-sm">
          <div className="flex justify-between text-ink-muted">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatINR(b.subtotal)}</span>
          </div>
          {Number(b.discount) > 0 && (
            <div className="flex justify-between text-ink-muted">
              <span>Discount</span>
              <span className="tabular-nums">- {formatINR(b.discount)}</span>
            </div>
          )}
          <div className="flex justify-between text-ink-muted">
            <span>Tax</span>
            <span className="tabular-nums">{formatINR(b.tax_amount)}</span>
          </div>
          <div className="flex justify-between font-medium text-ink text-base pt-2 border-t border-line">
            <span>Total Amount (INR)</span>
            <span className="tabular-nums">{formatINR(b.total_amount)}</span>
          </div>
        </div>
      </div>

      {Array.isArray(invoice.payments) && invoice.payments.length > 0 && (
        <div className="pt-2 border-t border-line">
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted mb-2">
            Recorded Payments
          </p>
          <div className="divide-y divide-line border border-line rounded-lg text-xs">
            {invoice.payments.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-3 py-2">
                <div>
                  <span className="font-medium text-ink">{p.payment_method}</span>
                  {p.payment_reference && (
                    <span className="text-ink-muted"> · Ref: {p.payment_reference}</span>
                  )}
                  <p className="text-[11px] text-ink-muted tabular-nums">
                    {formatDate(p.payment_date)}
                  </p>
                </div>
                <span className="font-medium text-success tabular-nums">
                  {formatINR(p.amount)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function BillingPage() {
  const { showToast } = useToast();

  const [mode, setMode] = useState('history'); // 'history' | 'create' | 'payments'
  const [statusTab, setStatusTab] = useState('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 250);

  const [invoices, setInvoices] = useState([]);
  const [invTotal, setInvTotal] = useState(0);
  const [invTotalPages, setInvTotalPages] = useState(0);
  const [invPage, setInvPage] = useState(1);
  const pageSize = 15;

  const [payments, setPayments] = useState([]);
  const [payTotal, setPayTotal] = useState(0);
  const [payTotalPages, setPayTotalPages] = useState(0);
  const [payPage, setPayPage] = useState(1);

  const [stats, setStats] = useState({ total: 0, paid: 0, pending: 0, partial: 0, collected: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Create invoice form state
  const [patientQuery, setPatientQuery] = useState('');
  const debouncedPatientQuery = useDebounce(patientQuery, 250);
  const [searchablePatients, setSearchablePatients] = useState([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [patientAppointments, setPatientAppointments] = useState([]);
  const [appointmentId, setAppointmentId] = useState('');
  const [consultationCharge, setConsultationCharge] = useState('');
  const [additionalCharges, setAdditionalCharges] = useState('0');
  const [discount, setDiscount] = useState('0');
  const [taxRate, setTaxRate] = useState(String(DEFAULT_TAX_RATE));
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');

  // Preview / Detail modal
  const [previewTarget, setPreviewTarget] = useState(null);

  // Payment modal
  const [payTarget, setPayTarget] = useState(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState(PAYMENT_METHODS.CASH);
  const [payRef, setPayRef] = useState('');
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState('');

  // Edit invoice modal
  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState({});
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState('');

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, allMeta, paidMeta, pendingMeta, partialMeta] = await Promise.all([
        billingService.listInvoices({
          page: invPage,
          page_size: pageSize,
          search: debouncedSearch.trim() || undefined,
          payment_status: statusTab === 'all' ? undefined : statusTab,
        }),
        billingService.listInvoices({ page: 1, page_size: 1 }),
        billingService.listInvoices({ payment_status: INVOICE_STATUS.PAID, page: 1, page_size: 1 }),
        billingService.listInvoices({ payment_status: INVOICE_STATUS.PENDING, page: 1, page_size: 1 }),
        billingService.listInvoices({ payment_status: INVOICE_STATUS.PARTIAL, page: 1, page_size: 1 }),
      ]);
      const items = listRes.items || [];
      setInvoices(items);
      setInvTotal(listRes.total || 0);
      setInvTotalPages(listRes.total_pages || 0);

      const pageCollected = items.reduce((s, i) => s + Number(i.paid_amount || 0), 0);
      setStats({
        total: allMeta.total || 0,
        paid: paidMeta.total || 0,
        pending: pendingMeta.total || 0,
        partial: partialMeta.total || 0,
        collected: pageCollected,
      });
    } catch (err) {
      setError(err.message || 'Unable to load invoices.');
    } finally {
      setLoading(false);
    }
  }, [invPage, debouncedSearch, statusTab]);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await billingService.listPayments({ page: payPage, page_size: pageSize });
      setPayments(res.items || []);
      setPayTotal(res.total || 0);
      setPayTotalPages(res.total_pages || 0);
    } catch (err) {
      setError(err.message || 'Unable to load payments.');
    } finally {
      setLoading(false);
    }
  }, [payPage]);

  useEffect(() => {
    if (mode === 'payments') loadPayments();
    else loadInvoices();
  }, [mode, loadInvoices, loadPayments]);

  // Search active patients when creating invoice
  useEffect(() => {
    if (mode !== 'create') return undefined;
    let cancelled = false;
    setSearchingPatients(true);
    patientService
      .list({
        search: debouncedPatientQuery.trim() || undefined,
        is_active: true,
        page: 1,
        page_size: 6,
      })
      .then((res) => {
        if (!cancelled) setSearchablePatients(res.items || []);
      })
      .catch(() => {
        if (!cancelled) setSearchablePatients([]);
      })
      .finally(() => {
        if (!cancelled) setSearchingPatients(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, debouncedPatientQuery]);

  // Load appointments for selected patient
  useEffect(() => {
    if (!selectedPatient) {
      setPatientAppointments([]);
      return;
    }
    appointmentService
      .getByPatient(selectedPatient.id)
      .then((res) => setPatientAppointments(res.items || []))
      .catch(() => setPatientAppointments([]));
  }, [selectedPatient]);

  const selectedAppointment = useMemo(
    () => patientAppointments.find((a) => String(a.id) === String(appointmentId)) || null,
    [patientAppointments, appointmentId]
  );

  const handleSelectAppointment = (aptId) => {
    setAppointmentId(aptId);
    const apt = patientAppointments.find((a) => String(a.id) === String(aptId));
    if (apt) setConsultationCharge(String(apt.consultation_fee ?? '0'));
  };

  // Display-only estimate (backend always computes & persists authoritative total)
  const estimate = useMemo(() => {
    const consult = Math.max(0, Number(consultationCharge || 0));
    const add = Math.max(0, Number(additionalCharges || 0));
    const disc = Math.max(0, Number(discount || 0));
    const rate = Math.max(0, Math.min(100, Number(taxRate || 0)));
    const subtotal = consult + add;
    const afterDisc = Math.max(0, subtotal - disc);
    const tax = (afterDisc * rate) / 100;
    return { subtotal, discount: disc, tax, total: afterDisc + tax };
  }, [consultationCharge, additionalCharges, discount, taxRate]);

  const handleCreateInvoice = async (andPrint = false) => {
    if (creating) return;
    if (!selectedPatient) {
      setCreateError('Please select a patient.');
      return;
    }
    if (!appointmentId) {
      setCreateError('Please select an appointment to invoice.');
      return;
    }

    setCreating(true);
    setCreateError('');
    try {
      const payload = {
        patient_id: selectedPatient.id,
        appointment_id: Number(appointmentId),
        consultation_charge:
          consultationCharge !== '' ? Number(consultationCharge).toFixed(2) : undefined,
        additional_charges: Number(additionalCharges || 0).toFixed(2),
        discount: Number(discount || 0).toFixed(2),
        tax_rate: Number(taxRate || 0).toFixed(2),
      };
      const created = await billingService.createInvoice(payload);
      showToast(
        `Invoice ${created.invoice_number} created (Total: ${formatINR(created.total_amount)}).`,
        'success'
      );
      setSelectedPatient(null);
      setAppointmentId('');
      setConsultationCharge('');
      setAdditionalCharges('0');
      setDiscount('0');
      setMode('history');
      await loadInvoices();
      if (andPrint) setPreviewTarget(created);
    } catch (err) {
      setCreateError(err.message || 'Unable to create invoice.');
    } finally {
      setCreating(false);
    }
  };

  const openPreview = async (inv) => {
    try {
      const detail = await billingService.getInvoice(inv.id);
      setPreviewTarget(detail);
    } catch (err) {
      showToast(err.message || 'Unable to load invoice details.', 'error');
    }
  };

  const openPayModal = (inv) => {
    setPayTarget(inv);
    setPayAmount(String(inv.outstanding_balance ?? '0'));
    setPayMethod(PAYMENT_METHODS.CASH);
    setPayRef('');
    setPayError('');
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (paying || !payTarget) return;
    const amt = Number(payAmount);
    if (!amt || amt <= 0) {
      setPayError('Payment amount must be greater than zero.');
      return;
    }
    setPaying(true);
    setPayError('');
    try {
      const res = await billingService.recordPayment(payTarget.id, {
        amount: amt.toFixed(2),
        payment_method: payMethod,
        payment_reference: payRef.trim() || null,
      });
      showToast(
        `Payment recorded (${res.payment_method}). Invoice ${res.invoice_number} is now ${res.invoice_payment_status}.`,
        'success'
      );
      setPayTarget(null);
      await loadInvoices();
    } catch (err) {
      setPayError(err.message || 'Failed to record payment.');
    } finally {
      setPaying(false);
    }
  };

  const openEditModal = (inv) => {
    setEditTarget(inv);
    setEditError('');
    setEditForm({
      consultation_charge: String(inv.consultation_charge ?? '0'),
      additional_charges: String(inv.additional_charges ?? '0'),
      discount: String(inv.discount ?? '0'),
      tax: String(inv.tax ?? '0'),
    });
  };

  const handleUpdateInvoice = async (e) => {
    e.preventDefault();
    if (editing || !editTarget) return;
    setEditing(true);
    setEditError('');
    try {
      const updated = await billingService.updateInvoice(editTarget.id, {
        consultation_charge: Number(editForm.consultation_charge || 0).toFixed(2),
        additional_charges: Number(editForm.additional_charges || 0).toFixed(2),
        discount: Number(editForm.discount || 0).toFixed(2),
        tax: Number(editForm.tax || 0).toFixed(2),
      });
      showToast(
        `${updated.invoice_number} updated (Total: ${formatINR(updated.total_amount)}).`,
        'success'
      );
      setEditTarget(null);
      await loadInvoices();
    } catch (err) {
      setEditError(err.message || 'Unable to update invoice.');
    } finally {
      setEditing(false);
    }
  };

  const statusTabs = [
    { value: 'all', label: 'All', count: stats.total },
    { value: INVOICE_STATUS.PENDING, label: 'Pending', count: stats.pending },
    { value: INVOICE_STATUS.PARTIAL, label: 'Partial', count: stats.partial },
    { value: INVOICE_STATUS.PAID, label: 'Paid', count: stats.paid },
  ];

  const invoiceColumns = [
    {
      key: 'invoice_number',
      label: 'Invoice #',
      render: (inv) => (
        <div>
          <p className="text-sm font-medium text-ink tabular-nums">{inv.invoice_number}</p>
          <p className="text-[11px] text-ink-muted tabular-nums">{formatDate(inv.created_at)}</p>
        </div>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (inv) => (
        <div>
          <p className="text-sm font-medium text-ink">{inv.patient?.full_name}</p>
          <p className="text-[11px] text-ink-muted tabular-nums">{inv.patient?.patient_code}</p>
        </div>
      ),
    },
    {
      key: 'doctor',
      label: 'Doctor',
      render: (inv) => (
        <span className="text-xs text-ink-muted">{inv.doctor?.full_name || '—'}</span>
      ),
    },
    {
      key: 'total_amount',
      label: 'Total (INR)',
      align: 'right',
      render: (inv) => (
        <span className="text-sm font-medium text-ink tabular-nums">
          {formatINR(inv.total_amount)}
        </span>
      ),
    },
    {
      key: 'outstanding_balance',
      label: 'Balance',
      align: 'right',
      render: (inv) => (
        <span className="text-xs text-ink-muted tabular-nums">
          {formatINR(inv.outstanding_balance)}
        </span>
      ),
    },
    {
      key: 'payment_status',
      label: 'Status',
      render: (inv) => <StatusBadge status={inv.payment_status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (inv) => (
        <div className="inline-flex items-center gap-1">
          {inv.payment_status !== INVOICE_STATUS.PAID &&
            inv.payment_status !== INVOICE_STATUS.VOID && (
              <>
                <Button
                  size="xs"
                  variant="softTeal"
                  icon={CreditCard}
                  onClick={() => openPayModal(inv)}
                >
                  Pay
                </Button>
                <Button
                  size="xs"
                  variant="ghost"
                  icon={Edit3}
                  onClick={() => openEditModal(inv)}
                >
                  Edit
                </Button>
              </>
            )}
          <Button size="xs" variant="ghost" icon={Eye} onClick={() => openPreview(inv)}>
            Preview
          </Button>
        </div>
      ),
    },
  ];

  const paymentColumns = [
    {
      key: 'id',
      label: 'Payment #',
      render: (p) => <span className="text-xs font-medium text-ink tabular-nums">#{p.id}</span>,
    },
    {
      key: 'invoice_number',
      label: 'Invoice',
      render: (p) => (
        <span className="text-sm font-medium text-ink tabular-nums">{p.invoice_number}</span>
      ),
    },
    {
      key: 'patient',
      label: 'Patient',
      render: (p) => (
        <div>
          <p className="text-sm text-ink">{p.patient?.full_name}</p>
          <p className="text-[11px] text-ink-muted tabular-nums">{p.patient?.patient_code}</p>
        </div>
      ),
    },
    {
      key: 'payment_method',
      label: 'Method',
      render: (p) => <span className="text-xs font-medium text-ink">{p.payment_method}</span>,
    },
    {
      key: 'payment_reference',
      label: 'Reference',
      render: (p) => (
        <span className="text-xs text-ink-muted tabular-nums">{p.payment_reference || '—'}</span>
      ),
    },
    {
      key: 'amount',
      label: 'Amount (INR)',
      align: 'right',
      render: (p) => (
        <span className="text-sm font-medium text-success tabular-nums">{formatINR(p.amount)}</span>
      ),
    },
    {
      key: 'payment_date',
      label: 'Date',
      render: (p) => (
        <span className="text-xs text-ink-muted tabular-nums">{formatDate(p.payment_date)}</span>
      ),
    },
    {
      key: 'payment_status',
      label: 'Status',
      render: (p) => <StatusBadge status={p.payment_status} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Billing & Invoicing"
        subtitle="Generate backend-calculated INR invoices, record Cash and Online payments, and print receipts."
        breadcrumbs={[
          { label: 'Reception', to: '/reception/dashboard' },
          { label: 'Billing' },
        ]}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant={mode === 'history' ? 'primary' : 'outline'}
              size="sm"
              icon={ReceiptText}
              onClick={() => setMode('history')}
            >
              Invoice History
            </Button>
            <Button
              variant={mode === 'payments' ? 'primary' : 'outline'}
              size="sm"
              icon={Wallet}
              onClick={() => setMode('payments')}
            >
              Payments
            </Button>
            <Button
              variant={mode === 'create' ? 'secondary' : 'outline'}
              size="sm"
              icon={Plus}
              onClick={() => {
                setCreateError('');
                setMode('create');
              }}
            >
              Create Invoice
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

      {/* Overview KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <StatCard
          title="Total Invoices"
          value={stats.total}
          subtitle="Issued across all visits"
          icon={ReceiptText}
          tone="navy"
        />
        <StatCard
          title="Paid Invoices"
          value={stats.paid}
          subtitle="Settled in full"
          icon={CheckCircle2}
          tone="green"
        />
        <StatCard
          title="Pending / Partial"
          value={stats.pending + stats.partial}
          subtitle={`${stats.pending} pending · ${stats.partial} partial`}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Collected (Page)"
          value={formatINR(stats.collected)}
          subtitle="From displayed invoices (INR)"
          icon={Wallet}
          tone="teal"
        />
      </div>

      {/* INVOICE HISTORY */}
      {mode === 'history' && (
        <Card>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
            <Tabs
              tabs={statusTabs}
              activeTab={statusTab}
              onChange={(t) => {
                setStatusTab(t);
                setInvPage(1);
              }}
            />
            <SearchField
              value={search}
              onChange={(val) => {
                setSearch(val);
                setInvPage(1);
              }}
              placeholder="Search invoice #, patient name, or code..."
              className="w-full md:w-72"
            />
          </div>

          {loading ? (
            <div className="py-12">
              <LoadingIndicator label="Loading invoices..." />
            </div>
          ) : (
            <>
              <DataTable
                columns={invoiceColumns}
                data={invoices}
                emptyIcon={ReceiptText}
                emptyTitle="No invoices found"
                emptyDescription="Create an invoice or switch status filters."
                emptyAction={
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={Plus}
                    onClick={() => setMode('create')}
                  >
                    Create Invoice
                  </Button>
                }
              />
              {invTotalPages > 1 && (
                <Pagination
                  page={invPage}
                  totalPages={invTotalPages}
                  totalItems={invTotal}
                  startIndex={(invPage - 1) * pageSize + 1}
                  endIndex={Math.min(invPage * pageSize, invTotal)}
                  onPageChange={setInvPage}
                />
              )}
            </>
          )}
        </Card>
      )}

      {/* PAYMENT HISTORY */}
      {mode === 'payments' && (
        <Card>
          <CardHeader
            title="Payment History"
            subtitle="Immutable ledger of recorded Cash and Online payments"
          />
          {loading ? (
            <div className="py-12">
              <LoadingIndicator label="Loading payments..." />
            </div>
          ) : (
            <>
              <DataTable
                columns={paymentColumns}
                data={payments}
                emptyIcon={Wallet}
                emptyTitle="No payments recorded yet"
                emptyDescription="Record payments against open invoices from Invoice History."
              />
              {payTotalPages > 1 && (
                <Pagination
                  page={payPage}
                  totalPages={payTotalPages}
                  totalItems={payTotal}
                  startIndex={(payPage - 1) * pageSize + 1}
                  endIndex={Math.min(payPage * pageSize, payTotal)}
                  onPageChange={setPayPage}
                />
              )}
            </>
          )}
        </Card>
      )}

      {/* CREATE INVOICE */}
      {mode === 'create' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <Card className="xl:col-span-7 space-y-5">
            <CardHeader
              title="Create Invoice"
              subtitle="Final totals are calculated and verified on the backend in INR (₹)"
            />

            {createError && (
              <div
                role="alert"
                className="rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
              >
                {createError}
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-ink mb-1.5">
                Search Patient <span className="text-danger">*</span>
              </label>
              <div className="relative mb-2">
                <Search className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={patientQuery}
                  onChange={(e) => setPatientQuery(e.target.value)}
                  placeholder="Search by name, Patient ID, or phone..."
                  className="w-full rounded-lg border border-line bg-surface pl-9 pr-9 py-2 text-sm text-ink focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                />
                {searchingPatients && (
                  <Loader2 className="h-4 w-4 animate-spin text-teal-600 absolute right-3 top-1/2 -translate-y-1/2" />
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto rounded-lg border border-line bg-[#F9FAFB] p-1.5">
                {searchablePatients.map((p) => {
                  const active = selectedPatient?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setSelectedPatient(p);
                        setAppointmentId('');
                        setConsultationCharge('');
                      }}
                      className={`flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                        active
                          ? 'bg-navy-900 text-white'
                          : 'bg-surface border border-line text-ink hover:border-teal-600/40'
                      }`}
                    >
                      <span className="font-medium truncate">{p.full_name}</span>
                      <span
                        className={`tabular-nums text-[10px] ${
                          active ? 'text-white/75' : 'text-ink-muted'
                        }`}
                      >
                        {p.patient_code}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Select Appointment"
                required
                placeholder="Choose an appointment..."
                value={appointmentId}
                onChange={(e) => handleSelectAppointment(e.target.value)}
                options={patientAppointments.map((a) => ({
                  value: String(a.id),
                  label: `${a.appointment_code} · ${formatDate(a.appointment_date, 'short')} ${formatTime(a.appointment_time)} [${a.status}]`,
                }))}
              />
              <Input
                label="Consultation Charge (INR)"
                type="number"
                min="0"
                step="0.01"
                value={consultationCharge}
                onChange={(e) => setConsultationCharge(e.target.value)}
                inputClassName="tabular-nums"
              />
            </div>

            {selectedAppointment && (
              <div className="rounded-lg border border-line bg-[#F9FAFB] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-medium text-ink">
                    {selectedAppointment.doctor?.full_name}
                  </span>
                  <span className="text-ink-muted">
                    {' '}
                    · {selectedAppointment.doctor?.department}
                  </span>
                </div>
                <span className="text-teal-600 font-medium tabular-nums">
                  Booking fee: {formatINR(selectedAppointment.consultation_fee)}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Additional Charges (INR)"
                type="number"
                min="0"
                step="0.01"
                value={additionalCharges}
                onChange={(e) => setAdditionalCharges(e.target.value)}
                inputClassName="tabular-nums"
              />
              <Input
                label="Discount (INR)"
                type="number"
                min="0"
                step="0.01"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                inputClassName="tabular-nums"
              />
              <Input
                label="Tax Rate (%)"
                type="number"
                min="0"
                max="100"
                step="0.01"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                inputClassName="tabular-nums"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
              <p className="text-[11px] text-ink-muted inline-flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                Record Cash or Online payments after saving the invoice.
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" disabled={creating} onClick={() => setMode('history')}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  icon={Check}
                  loading={creating}
                  disabled={creating}
                  onClick={() => handleCreateInvoice(false)}
                >
                  Save Invoice
                </Button>
                <Button
                  variant="secondary"
                  icon={Printer}
                  loading={creating}
                  disabled={creating}
                  onClick={() => handleCreateInvoice(true)}
                >
                  Save &amp; Print
                </Button>
              </div>
            </div>
          </Card>

          <Card className="xl:col-span-5">
            <CardHeader
              title="Estimated Breakdown"
              subtitle="Final authoritative total is computed by the backend upon saving"
            />
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between text-ink-muted">
                <span>Consultation Charge</span>
                <span className="tabular-nums">{formatINR(consultationCharge || 0)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Additional Charges</span>
                <span className="tabular-nums">{formatINR(additionalCharges || 0)}</span>
              </div>
              <div className="flex justify-between text-ink pt-2 border-t border-line">
                <span>Subtotal</span>
                <span className="tabular-nums font-medium">{formatINR(estimate.subtotal)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Discount</span>
                <span className="tabular-nums">- {formatINR(estimate.discount)}</span>
              </div>
              <div className="flex justify-between text-ink-muted">
                <span>Tax ({taxRate || 0}%)</span>
                <span className="tabular-nums">{formatINR(estimate.tax)}</span>
              </div>
              <div className="flex justify-between text-ink text-base font-medium pt-2 border-t border-line">
                <span>Estimated Total</span>
                <span className="tabular-nums">{formatINR(estimate.total)}</span>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Printable Preview Modal */}
      <Modal
        open={Boolean(previewTarget)}
        onClose={() => setPreviewTarget(null)}
        title="Invoice Preview"
        size="lg"
        footer={
          previewTarget && (
            <>
              <Button variant="outline" onClick={() => setPreviewTarget(null)}>
                Close
              </Button>
              <Button variant="primary" icon={Printer} onClick={() => window.print()}>
                Print Invoice
              </Button>
            </>
          )
        }
      >
        {previewTarget && <InvoiceDocument invoice={previewTarget} />}
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => !paying && setPayTarget(null)}
        title={payTarget ? `Record Payment — ${payTarget.invoice_number}` : ''}
        subtitle={
          payTarget
            ? `Outstanding Balance: ${formatINR(payTarget.outstanding_balance)}`
            : ''
        }
        size="sm"
        footer={
          <>
            <Button variant="outline" disabled={paying} onClick={() => setPayTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="secondary"
              icon={CreditCard}
              loading={paying}
              disabled={paying}
              onClick={handleRecordPayment}
            >
              Record Payment
            </Button>
          </>
        }
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          {payError && (
            <div className="rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2 text-xs text-danger">
              {payError}
            </div>
          )}
          <Input
            label="Amount (INR)"
            type="number"
            min="0.01"
            step="0.01"
            required
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
            inputClassName="tabular-nums"
          />
          <Select
            label="Payment Method"
            value={payMethod}
            onChange={(e) => setPayMethod(e.target.value)}
            options={[
              { value: PAYMENT_METHODS.CASH, label: 'Cash' },
              { value: PAYMENT_METHODS.ONLINE, label: 'Online' },
            ]}
          />
          <Input
            label="Payment Reference (Optional)"
            placeholder="e.g., UPI / card / receipt ref"
            value={payRef}
            onChange={(e) => setPayRef(e.target.value)}
          />
          <p className="text-[11px] text-ink-muted">
            Records local payment bookkeeping only (no external payment gateway connected).
          </p>
        </form>
      </Modal>

      {/* Edit Invoice Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => !editing && setEditTarget(null)}
        title={editTarget ? `Edit Invoice — ${editTarget.invoice_number}` : ''}
        subtitle="Totals are recalculated server-side. Cannot go below already paid amount."
        size="sm"
        footer={
          <>
            <Button variant="outline" disabled={editing} onClick={() => setEditTarget(null)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              loading={editing}
              disabled={editing}
              onClick={handleUpdateInvoice}
            >
              Save Changes
            </Button>
          </>
        }
      >
        <form onSubmit={handleUpdateInvoice} className="space-y-3">
          {editError && (
            <div className="rounded-lg border border-danger-border bg-danger-soft px-3.5 py-2 text-xs text-danger">
              {editError}
            </div>
          )}
          <Input
            label="Consultation Charge (INR)"
            type="number"
            min="0"
            step="0.01"
            value={editForm.consultation_charge || ''}
            onChange={(e) =>
              setEditForm((p) => ({ ...p, consultation_charge: e.target.value }))
            }
          />
          <Input
            label="Additional Charges (INR)"
            type="number"
            min="0"
            step="0.01"
            value={editForm.additional_charges || ''}
            onChange={(e) =>
              setEditForm((p) => ({ ...p, additional_charges: e.target.value }))
            }
          />
          <Input
            label="Discount (INR)"
            type="number"
            min="0"
            step="0.01"
            value={editForm.discount || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, discount: e.target.value }))}
          />
          <Input
            label="Tax Amount (INR)"
            type="number"
            min="0"
            step="0.01"
            value={editForm.tax || ''}
            onChange={(e) => setEditForm((p) => ({ ...p, tax: e.target.value }))}
          />
        </form>
      </Modal>
    </div>
  );
}
