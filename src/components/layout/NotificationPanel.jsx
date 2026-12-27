import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, ListOrdered } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { appointmentService } from '../../services';
import { APPOINTMENT_STATUS, USER_ROLES } from '../../utils/constants';
import { formatTime } from '../../utils/formatters';

export function NotificationPanel() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [readIds, setReadIds] = useState(() => new Set());
  const rootRef = useRef(null);

  const isDoctor = user?.role === USER_ROLES.DOCTOR;

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    const load = async () => {
      try {
        const res = await appointmentService.getToday({
          status: APPOINTMENT_STATUS.ONGOING,
        });
        if (active) setItems((res.items || []).slice(0, 8));
      } catch {
        // Silent notification poll failure
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [user, open]);

  const unreadCount = items.filter((i) => !readIds.has(i.id)).length;

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const markAllRead = () => {
    setReadIds(new Set(items.map((i) => i.id)));
  };

  const handleItemClick = (item) => {
    setReadIds((prev) => new Set(prev).add(item.id));
    setOpen(false);
    navigate(isDoctor ? `/doctor/consultation/${item.id}` : '/reception/queue');
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={open}
        className="relative p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-[#F4F7FA] transition-colors"
      >
        <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} />
        {unreadCount > 0 && (
          <span
            className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-danger ring-2 ring-surface"
            aria-hidden="true"
          />
        )}
      </button>

      {open && (
        <div className="absolute right-0 mt-1.5 w-[320px] sm:w-[360px] rounded-xl border border-line bg-surface shadow-[var(--shadow-overlay)] z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-line bg-[#F9FAFB]">
            <div className="flex items-center gap-2">
              <p className="text-sm font-medium text-ink">Active Queue</p>
              {unreadCount > 0 && (
                <span className="rounded bg-teal-50 border border-teal-100 px-1.5 py-0.5 text-[11px] font-medium text-teal-600 tabular-nums">
                  {unreadCount} ongoing
                </span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllRead}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:text-teal-700 transition-colors"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-line">
            {items.length === 0 ? (
              <div className="py-8 px-4 text-center text-xs text-ink-muted">
                No ongoing appointments right now.
              </div>
            ) : (
              items.map((item) => {
                const isUnread = !readIds.has(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleItemClick(item)}
                    className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[#F9FAFB] ${
                      isUnread ? 'bg-teal-50/35' : 'bg-surface'
                    }`}
                  >
                    <div className="h-8 w-8 rounded-lg border border-line bg-[#F4F7FA] flex items-center justify-center shrink-0 mt-0.5">
                      <ListOrdered className="h-4 w-4 text-teal-600" strokeWidth={1.75} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-ink truncate">
                          {item.patient_name}
                        </p>
                        {isUnread && (
                          <span className="h-1.5 w-1.5 rounded-full bg-teal-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-ink-muted mt-0.5 truncate">
                        {item.appointment_code} · {item.doctor_name}
                      </p>
                      <p className="text-[11px] text-ink-muted/75 mt-1 tabular-nums">
                        {formatTime(item.appointment_time)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
