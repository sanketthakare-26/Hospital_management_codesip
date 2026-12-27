import api, { cleanParams } from './api';

export const doctorService = {
  async list(params = {}) {
    const { data } = await api.get('/api/doctors/', { params: cleanParams(params) });
    return data;
  },

  async getById(doctorId) {
    const { data } = await api.get(`/api/doctors/${doctorId}`);
    return data;
  },

  async create(payload) {
    const { data } = await api.post('/api/doctors/', payload);
    return data;
  },

  async update(doctorId, payload) {
    const { data } = await api.put(`/api/doctors/${doctorId}`, payload);
    return data;
  },

  async setStatus(doctorId, isActive) {
    const { data } = await api.patch(`/api/doctors/${doctorId}/status`, {
      is_active: isActive,
    });
    return data;
  },

  async getAppointments(doctorId, params = {}) {
    const { data } = await api.get(`/api/doctors/${doctorId}/appointments`, {
      params: cleanParams(params),
    });
    return data;
  },

  async getDashboard(doctorId) {
    const { data } = await api.get(`/api/doctors/${doctorId}/dashboard`);
    return data;
  },
};
