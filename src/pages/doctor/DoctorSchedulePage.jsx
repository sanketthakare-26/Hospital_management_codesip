import { useState } from 'react';
import { Save, Clock, MapPin, Stethoscope } from 'lucide-react';
import { PageHeader } from '../../components/common/PageHeader';
import { Card, CardHeader } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Select } from '../../components/forms/Select';
import { useAuth } from '../../context/AuthContext';
import { useAppData } from '../../context/AppDataContext';
import { useToast } from '../../context/ToastContext';
import { DOCTOR_AVAILABILITY } from '../../utils/constants';

export function DoctorSchedulePage() {
  const { user } = useAuth();
  const { doctorMap, formatMoney, updateDoctorAvailability, updateDoctorSchedule } = useAppData();
  const { showToast } = useToast();

  const doctorId = user?.doctor_id || 'doc_1';
  const doctor = doctorMap[doctorId];

  const [schedule, setSchedule] = useState(doctor?.schedule || []);
  const [slotDuration, setSlotDuration] = useState(doctor?.slot_duration_minutes || 30);

  const handleDayToggle = (idx) => {
    setSchedule((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              active: !row.active,
              start: !row.active && !row.start ? '09:00' : row.start,
              end: !row.active && !row.end ? '17:00' : row.end,
            }
          : row
      )
    );
  };

  const handleTimeChange = (idx, field, val) => {
    setSchedule((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  };

  const handleSave = () => {
    updateDoctorSchedule(doctorId, schedule, Number(slotDuration));
    showToast('Weekly consultation schedule updated.', 'success');
  };

  if (!doctor) return null;

  return (
    <div>
      <PageHeader
        title="My Schedule & Availability"
        subtitle="Manage your live clinic status, weekly OPD shift hours, and consultation slot duration."
        breadcrumbs={[
          { label: 'Doctor Portal', to: '/doctor/dashboard' },
          { label: 'My Schedule' },
        ]}
        actions={
          <Button variant="secondary" size="sm" icon={Save} onClick={handleSave}>
            Save Schedule
          </Button>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-4 space-y-5">
          <Card>
            <CardHeader title="Clinic Profile" subtitle={doctor.department} />
            <div className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-ink-muted">Current Status</span>
                <StatusBadge status={doctor.availability} />
              </div>
              <div className="flex items-center gap-2 text-ink">
                <Stethoscope className="h-4 w-4 text-teal-600" strokeWidth={1.75} />
                <span>{doctor.specialization}</span>
              </div>
              <div className="flex items-center gap-2 text-ink">
                <MapPin className="h-4 w-4 text-teal-600" strokeWidth={1.75} />
                <span>Room {doctor.room_number}</span>
              </div>
              <div className="flex items-center gap-2 text-ink">
                <Clock className="h-4 w-4 text-teal-600" strokeWidth={1.75} />
                <span className="tabular-nums">
                  Fee: <strong className="font-medium">{formatMoney(doctor.consultation_fee)}</strong>
                </span>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-line">
              <Select
                label="Set Live Availability"
                value={doctor.availability}
                onChange={(e) => {
                  updateDoctorAvailability(doctorId, e.target.value);
                  showToast('Live status updated across Reception & Doctor portals.', 'info');
                }}
                options={[
                  { value: DOCTOR_AVAILABILITY.AVAILABLE, label: 'Available' },
                  { value: DOCTOR_AVAILABILITY.IN_SESSION, label: 'In Session' },
                  { value: DOCTOR_AVAILABILITY.ON_BREAK, label: 'On Break' },
                  { value: DOCTOR_AVAILABILITY.OFF_DUTY, label: 'Off Duty' },
                ]}
              />
            </div>
          </Card>

          <Card>
            <Select
              label="Default Slot Duration"
              value={String(slotDuration)}
              onChange={(e) => setSlotDuration(e.target.value)}
              options={[
                { value: '15', label: '15 minutes' },
                { value: '20', label: '20 minutes' },
                { value: '30', label: '30 minutes' },
                { value: '45', label: '45 minutes' },
                { value: '60', label: '60 minutes' },
              ]}
              hint="Used by reception when allocating new appointment slots."
            />
          </Card>
        </div>

        <Card className="xl:col-span-8">
          <CardHeader
            title="Weekly Consultation Hours"
            subtitle="Toggle active clinic days and adjust shift timings"
          />

          <div className="divide-y divide-line">
            {schedule.map((row, idx) => (
              <div
                key={row.day}
                className="py-3.5 flex flex-wrap items-center justify-between gap-4"
              >
                <label className="flex items-center gap-3 w-40 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={row.active}
                    onChange={() => handleDayToggle(idx)}
                    className="h-4 w-4 rounded border-line text-teal-600 focus:ring-teal-600/25"
                  />
                  <span
                    className={`text-sm font-medium ${
                      row.active ? 'text-ink' : 'text-ink-muted'
                    }`}
                  >
                    {row.day}
                  </span>
                </label>

                {row.active ? (
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <input
                      type="time"
                      value={row.start}
                      onChange={(e) => handleTimeChange(idx, 'start', e.target.value)}
                      className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink tabular-nums focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                    />
                    <span className="text-xs text-ink-muted font-medium">to</span>
                    <input
                      type="time"
                      value={row.end}
                      onChange={(e) => handleTimeChange(idx, 'end', e.target.value)}
                      className="rounded-lg border border-line bg-surface px-3 py-1.5 text-sm text-ink tabular-nums focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15"
                    />
                  </div>
                ) : (
                  <span className="text-xs font-medium text-ink-muted bg-[#F4F7FA] border border-line rounded-md px-2.5 py-1">
                    Day Off
                  </span>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
