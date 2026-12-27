import api from './api';
import { readMockDb, writeMockDb, deduplicateById } from './storageStore';
import { USE_MOCK_API } from '../utils/constants';
import { generateId, getTodayISO } from '../utils/formatters';

/**
 * Lab Service — maps to future FastAPI `/api/v1/lab-orders` endpoints & MySQL `lab_orders` table.
 */
export const labService = {
  endpoint: '/lab-orders',

  async getAll(params = {}) {
    if (!USE_MOCK_API) {
      const { data } = await api.get(this.endpoint, { params });
      return data;
    }
    return readMockDb().lab_orders || [];
  },

  async create(payload) {
    if (!USE_MOCK_API) {
      const { data } = await api.post(this.endpoint, payload);
      return data;
    }
    const db = readMockDb();
    const orders = db.lab_orders || [];
    const created = {
      ...payload,
      id: generateId('lab'),
      order_number: `LAB-${new Date().getFullYear()}-${String(201 + orders.length).padStart(4, '0')}`,
      status: 'ordered',
      ordered_date: payload.ordered_date || getTodayISO(),
      result_summary: '',
    };
    db.lab_orders = deduplicateById([created, ...orders]);
    writeMockDb(db);
    return created;
  },

  async update(id, updates) {
    if (!USE_MOCK_API) {
      const { data } = await api.patch(`${this.endpoint}/${id}`, updates);
      return data;
    }
    const db = readMockDb();
    let updated = null;
    db.lab_orders = (db.lab_orders || []).map((o) => {
      if (o.id === id) {
        updated = { ...o, ...updates, updated_at: new Date().toISOString() };
        return updated;
      }
      return o;
    });
    writeMockDb(db);
    return updated;
  },
};
