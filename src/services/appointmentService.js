import api, { cleanParams } from './api';

export const appointmentService = {
  async list(params = {}) {
    const { data } = await api.get('/api/appointments/', { params: cleanParams(params) });
    return data;
  },

  async getToday(params = {}) {
    const { data } = await api.get('/api/appointments/today', {
      params: cleanParams(params),
    });
    return data;
  },

  async getById(appointmentId) {
    const { data } = await api.get(`/api/appointments/${appointmentId}`);
    return data;
  },

  async create(payload) {
    const { data } = await api.post('/api/appointments/', payload);
    return data;
  },

  async update(appointmentId, payload) {
    const { data } = await api.put(`/api/appointments/${appointmentId}`, payload);
    return data;
  },

  async updateStatus(appointmentId, status) {
    const { data } = await api.patch(`/api/appointments/${appointmentId}/status`, {
      status,
    });
    return data;
  },

  async getByPatient(patientId) {
    const { data } = await api.get(`/api/appointments/patient/${patientId}`);
    return data;
  },

  async getByDoctor(doctorId, params = {}) {
    const { data } = await api.get(`/api/appointments/doctor/${doctorId}`, {
      params: cleanParams(params),
    });
    return data;
  },
};
