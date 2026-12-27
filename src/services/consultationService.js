import api, { cleanParams } from './api';

export const consultationService = {
  async list(params = {}) {
    const { data } = await api.get('/api/consultations/', {
      params: cleanParams(params),
    });
    return data;
  },

  async getById(consultationId) {
    const { data } = await api.get(`/api/consultations/${consultationId}`);
    return data;
  },

  async create(payload) {
    const { data } = await api.post('/api/consultations/', payload);
    return data;
  },

  async update(consultationId, payload) {
    const { data } = await api.put(`/api/consultations/${consultationId}`, payload);
    return data;
  },

  async createPrescription(consultationId, payload) {
    const { data } = await api.post(
      `/api/consultations/${consultationId}/prescriptions`,
      payload
    );
    return data;
  },
};
