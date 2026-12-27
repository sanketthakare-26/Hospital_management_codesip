import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Users,
  CalendarClock,
  ReceiptText,
  Stethoscope,
  X,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useDebounce } from '../../hooks/useDebounce';
import {
  appointmentService,
  billingService,
  doctorService,
  patientService,
} from '../../services';
import { USER_ROLES } from '../../utils/constants';
import { formatDate } from '../../utils/formatters';

export function GlobalSearch() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState([]);
  const inputRef = useRef(null);
  const rootRef = useRef(null);

  const debouncedQuery = useDebounce(query, 250);
  const isDoctor = user?.role === USER_ROLES.DOCTOR;

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === 'Escape') {
        setOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  useEffect(() => {
    const q = debouncedQuery.trim();
    if (!q) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const tasks = [
      patientService.list({ search: q, page: 1, page_size: 3 }),
      appointmentService.list({ search: q, page: 1, page_size: 3 }),
    ];
    if (!isDoctor) {
      tasks.push(billingService.listInvoices({ search: q, page: 1, page_size: 2 }));
      tasks.push(doctorService.list({ search: q, page: 1, page_size: 2 }));
    }

    Promise.allSettled(tasks)
      .then((settled) => {
        if (cancelled) return;
        const matches = [];
        const [patRes, aptRes, invRes, docRes] = settled;

        if (patRes?.status === 'fulfilled') {
          patRes.value.items.forEach((p) => {
            matches.push({
              id: `p_${p.id}`,
              category: 'Patient',
              title: p.full_name,
              subtitle: `${p.patient_code} · ${p.mobile_number}`,
              icon: Users,
              to: isDoctor
                ? `/doctor/patients/${p.id}/history`
                : `/reception/patients/${p.id}`,
            });
          });
        }
        if (aptRes?.status === 'fulfilled') {
          aptRes.value.items.forEach((a) => {
            matches.push({
              id: `a_${a.id}`,
              category: 'Appointment',
              title: `${a.appointment_code} — ${a.patient?.full_name || ''}`,
              subtitle: `${formatDate(a.appointment_date, 'short')} · ${a.status}`,
              icon: CalendarClock,
              to: isDoctor ? `/doctor/consultation/${a.id}` : '/reception/queue',
            });
          });
        }
        if (!isDoctor && invRes?.status === 'fulfilled') {
          invRes.value.items.forEach((inv) => {
            matches.push({
              id: `i_${inv.id}`,
              category: 'Invoice',
              title: inv.invoice_number,
              subtitle: `${inv.patient?.full_name || ''} · ${inv.payment_status}`,
              icon: ReceiptText,
              to: '/reception/billing',
            });
          });
        }
        if (!isDoctor && docRes?.status === 'fulfilled') {
          docRes.value.items.forEach((d) => {
            matches.push({
              id: `d_${d.id}`,
              category: 'Doctor',
              title: d.full_name,
              subtitle: `${d.department} · ${d.doctor_code}`,
              icon: Stethoscope,
              to: '/reception/doctors',
            });
          });
        }
        setResults(matches);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [debouncedQuery, isDoctor]);

  const handleSelect = (item) => {
    setOpen(false);
    setQuery('');
    navigate(item.to);
  };

  return (
    <div ref={rootRef} className="relative hidden md:block w-56 lg:w-72">
      <Search
        className="h-4 w-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
        strokeWidth={1.75}
      />
      <input
        ref={inputRef}
        type="text"
        value={query}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        placeholder="Search patients, appointments..."
        aria-label="Global search"
        className="w-full rounded-lg border border-line bg-[#F9FAFB] pl-9 pr-14 py-1.5 text-[13px] text-ink placeholder:text-ink-muted/80 focus:bg-surface focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-colors"
      />
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600 absolute right-3 top-1/2 -translate-y-1/2" />
      ) : query ? (
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setResults([]);
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-ink-muted hover:text-ink"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : (
        <kbd className="absolute right-2 top-1/2 -translate-y-1/2 rounded border border-line bg-surface px-1.5 py-0.5 text-[10px] font-medium text-ink-muted">
          ⌘K
        </kbd>
      )}

      {open && query.trim().length > 0 && (
        <div className="absolute left-0 right-0 mt-1.5 rounded-lg border border-line bg-surface shadow-[var(--shadow-overlay)] z-50 overflow-hidden">
          {loading && results.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-ink-muted">
              Searching records...
            </div>
          ) : results.length === 0 ? (
            <div className="px-4 py-5 text-center text-xs text-ink-muted">
              No matches found for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="max-h-80 overflow-y-auto divide-y divide-line">
              {results.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item)}
                    className="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-[#F4F7FA] transition-colors"
                  >
                    <div className="h-8 w-8 rounded-md border border-line bg-[#F9FAFB] flex items-center justify-center shrink-0">
                      <Icon className="h-4 w-4 text-teal-600" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-ink truncate">{item.title}</p>
                      <p className="text-[11px] text-ink-muted truncate">{item.subtitle}</p>
                    </div>
                    <span className="text-[10px] font-medium uppercase tracking-wide text-ink-muted bg-[#F4F7FA] px-1.5 py-0.5 rounded shrink-0">
                      {item.category}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
