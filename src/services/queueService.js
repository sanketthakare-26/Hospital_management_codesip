import api from './api';
import { readMockDb, writeMockDb } from './storageStore';
import {
  APPOINTMENT_STATUS,
  USE_MOCK_API,
  normalizeAppointmentStatus,
} from '../utils/constants';
import { getTodayISO } from '../utils/formatters';

/**
 * Queue Service — maps to future FastAPI `/api/v1/queue` endpoints.
 * Simplified two-status model: ONGOING and COMPLETED.
 */
export const queueService = {
  endpoint: '/queue',

  async getTodayQueue(doctorId = null) {
    if (!USE_MOCK_API) {
      const { data } = await api.get(this.endpoint, {
        params: doctorId ? { doctor_id: doctorId } : undefined,
      });
      return data;
    }
    const today = getTodayISO();
    return readMockDb()
      .appointments.map((a) => ({
        ...a,
        status: normalizeAppointmentStatus(a.status),
      }))
      .filter(
        (a) =>
          a.appointment_date === today &&
          a.status === APPOINTMENT_STATUS.ONGOING &&
          (!doctorId || a.doctor_id === doctorId)
      );
  },

  async updateQueueStatus(appointmentId, status) {
    const normalized = normalizeAppointmentStatus(status);
    if (!USE_MOCK_API) {
      const { data } = await api.patch(`${this.endpoint}/${appointmentId}/status`, {
        status: normalized,
      });
      return data;
    }
    const db = readMockDb();
    let updated = null;
    db.appointments = db.appointments.map((a) => {
      if (a.id === appointmentId) {
        updated = {
          ...a,
          status: normalized,
          completed_at:
            normalized === APPOINTMENT_STATUS.COMPLETED
              ? new Date().toISOString()
              : null,
          updated_at: new Date().toISOString(),
        };
        return updated;
      }
      return a;
    });
    writeMockDb(db);
    return updated;
  },
};
