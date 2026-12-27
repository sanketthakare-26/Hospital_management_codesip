import api, { cleanParams } from './api';

export const patientService = {
  async list(params = {}) {
    const { data } = await api.get('/api/patients/', { params: cleanParams(params) });
    return data;
  },

  async getById(patientId) {
    const { data } = await api.get(`/api/patients/${patientId}`);
    return data;
  },

  async create(payload) {
    const response = await api.post('/api/patients/', payload);
    const warning = response.headers?.['x-warning'] || null;
    return { patient: response.data, warning };
  },

  async update(patientId, payload) {
    const { data } = await api.put(`/api/patients/${patientId}`, payload);
    return data;
  },

  async setStatus(patientId, isActive) {
    const { data } = await api.patch(`/api/patients/${patientId}/status`, {
      is_active: isActive,
    });
    return data;
  },

  async getAppointments(patientId) {
    const { data } = await api.get(`/api/patients/${patientId}/appointments`);
    return data;
  },

  async getConsultations(patientId, params = {}) {
    const { data } = await api.get(`/api/patients/${patientId}/consultations`, {
      params: cleanParams(params),
    });
    return data;
  },

  async getInvoices(patientId, params = {}) {
    const { data } = await api.get(`/api/patients/${patientId}/invoices`, {
      params: cleanParams(params),
    });
    return data;
  },
};
