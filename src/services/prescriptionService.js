import api, { cleanParams } from './api';

export const prescriptionService = {
  async list(params = {}) {
    const { data } = await api.get('/api/prescriptions/', {
      params: cleanParams(params),
    });
    return data;
  },

  async getById(prescriptionId) {
    const { data } = await api.get(`/api/prescriptions/${prescriptionId}`);
    return data;
  },

  async update(prescriptionId, payload) {
    const { data } = await api.put(`/api/prescriptions/${prescriptionId}`, payload);
    return data;
  },
};
