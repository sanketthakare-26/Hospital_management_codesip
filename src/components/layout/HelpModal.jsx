import { Link } from 'react-router-dom';
import { Keyboard, SwatchBook, ShieldCheck } from 'lucide-react';
import { Modal } from '../common/Modal';
import { Button } from '../common/Button';

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', label: 'Focus global search across patients, tokens, invoices' },
  { keys: 'Esc', label: 'Close open modal, drawer, dropdown, or search popover' },
];

export function HelpModal({ open, onClose }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="SmartCare Help & Reference"
      subtitle="Quick shortcuts, workspace guide, and design system reference"
      size="md"
      footer={
        <>
          <Link to="/design-system" onClick={onClose}>
            <Button variant="outline" icon={SwatchBook}>
              Open Design System
            </Button>
          </Link>
          <Button variant="primary" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-lg border border-line bg-[#F9FAFB] p-3.5">
          <div className="h-8 w-8 rounded-lg bg-navy-900 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4 w-4 text-white" />
          </div>
          <div className="text-xs leading-relaxed text-ink-muted">
            <p className="font-medium text-ink mb-0.5">Live Frontend Sync</p>
            Changes made in Reception (patient registration, check-ins, queue updates)
            reflect immediately inside the Doctor Portal via shared local storage state.
            Use <strong className="text-ink">Reset Demo Data</strong> in your profile menu
            to restore sample records.
          </div>
        </div>

        <div>
          <h4 className="text-xs font-medium uppercase tracking-wider text-ink-muted flex items-center gap-1.5 mb-2.5">
            <Keyboard className="h-3.5 w-3.5" />
            Keyboard Shortcuts
          </h4>
          <div className="divide-y divide-line rounded-lg border border-line">
            {SHORTCUTS.map((s) => (
              <div
                key={s.keys}
                className="flex items-center justify-between gap-4 px-3.5 py-2.5 text-xs"
              >
                <span className="text-ink-muted">{s.label}</span>
                <kbd className="rounded border border-line bg-[#F4F7FA] px-2 py-0.5 font-medium text-ink whitespace-nowrap">
                  {s.keys}
                </kbd>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  );
}
