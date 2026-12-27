import { ShieldCheck } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { capitalize, formatDate } from '../../utils/formatters';

export function PrescriptionDocument({
  prescription,
  patient,
  doctor,
  diagnosis,
  advice,
}) {
  const meds = prescription?.medicines || prescription?.medications || [];

  return (
    <div className="print-area bg-surface rounded-[10px] border border-line p-6 sm:p-7 space-y-5 text-sm">
      {/* Hospital Branding & Doctor Details */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-navy-900 pb-4">
        <div className="flex items-start gap-3">
          <div className="h-10 w-10 rounded-lg bg-navy-900 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="h-5 w-5 text-white" strokeWidth={1.85} />
          </div>
          <div>
            <p className="text-base font-medium text-ink tracking-tight">
              SmartCare Hospital
            </p>
            <p className="text-xs text-ink-muted">Outpatient Clinical Services</p>
            <div className="mt-1.5 text-xs text-ink">
              <span className="font-medium">{doctor?.full_name || 'Attending Physician'}</span>
            </div>
            <p className="text-[11px] text-teal-600 font-medium">
              {doctor?.department || ''}
              {doctor?.specialization ? ` · ${doctor.specialization}` : ''}
            </p>
          </div>
        </div>

        <div className="text-right text-xs space-y-1">
          <p className="text-sm font-medium text-ink tabular-nums">
            {prescription?.id ? `RX-${prescription.id}` : 'RX-PREVIEW'}
          </p>
          <p className="text-ink-muted tabular-nums">
            Date: {formatDate(prescription?.prescription_date || new Date().toISOString())}
          </p>
          <div className="flex justify-end">
            <StatusBadge status={prescription?.id ? 'issued' : 'draft'} />
          </div>
        </div>
      </div>

      {/* Patient Details */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-lg border border-line bg-[#F9FAFB] p-3.5 text-xs">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Patient Name
          </p>
          <p className="font-medium text-ink mt-0.5">{patient?.full_name || '—'}</p>
        </div>
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Patient ID
          </p>
          <p className="font-medium text-ink tabular-nums mt-0.5">
            {patient?.patient_code || '—'}
          </p>
        </div>
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Age / Gender
          </p>
          <p className="font-medium text-ink mt-0.5 capitalize tabular-nums">
            {patient?.age != null ? `${patient.age} yrs` : '—'} ·{' '}
            {capitalize(patient?.gender || '—')}
          </p>
        </div>
      </div>

      {diagnosis && (
        <div>
          <p className="text-[10px] font-medium uppercase tracking-wider text-ink-muted">
            Diagnosis
          </p>
          <p className="mt-1 text-sm font-medium text-ink">{diagnosis}</p>
        </div>
      )}

      {/* Medicine Table */}
      <div>
        <p className="text-base font-serif font-semibold text-navy-900 mb-2">Rx</p>
        <div className="overflow-x-auto rounded-lg border border-line">
          <table className="w-full min-w-[540px] text-left text-xs border-collapse">
            <thead className="bg-[#F9FAFB] border-b border-line text-[10px] font-medium uppercase tracking-wider text-ink-muted">
              <tr>
                <th className="py-2 px-3">Medicine</th>
                <th className="py-2 px-3">Strength</th>
                <th className="py-2 px-3">Dosage</th>
                <th className="py-2 px-3">Frequency</th>
                <th className="py-2 px-3">Duration</th>
                <th className="py-2 px-3 text-center">Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {meds.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 px-3 text-center text-ink-muted">
                    No medicines added yet.
                  </td>
                </tr>
              ) : (
                meds.map((m, idx) => (
                  <tr key={m.id || idx}>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-ink">{m.medicine_name || m.name || '—'}</p>
                      {m.instructions && (
                        <p className="text-[11px] text-ink-muted mt-0.5">{m.instructions}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-ink-muted tabular-nums">
                      {m.strength || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-ink">{m.dosage || '—'}</td>
                    <td className="py-2.5 px-3 text-ink">{m.frequency || '—'}</td>
                    <td className="py-2.5 px-3 text-ink tabular-nums">
                      {m.duration || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center text-ink tabular-nums">
                      {m.quantity || '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {(prescription?.notes || advice) && (
        <div className="space-y-2.5 rounded-lg border border-line bg-[#F9FAFB] p-3.5 text-xs">
          {prescription?.notes && (
            <div>
              <p className="font-medium text-ink">Instructions</p>
              <p className="text-ink-muted mt-0.5 leading-relaxed">{prescription.notes}</p>
            </div>
          )}
          {advice && (
            <div>
              <p className="font-medium text-ink">Treatment Advice</p>
              <p className="text-ink-muted mt-0.5 leading-relaxed">{advice}</p>
            </div>
          )}
        </div>
      )}

      {/* Signature Line */}
      <div className="pt-8 flex justify-end">
        <div className="text-center border-t border-line pt-2 w-52">
          <p className="text-xs font-medium text-ink">
            {doctor?.full_name || 'Attending Physician'}
          </p>
          <p className="text-[11px] text-ink-muted">
            {doctor?.specialization || doctor?.department || ''}
          </p>
        </div>
      </div>
    </div>
  );
}
