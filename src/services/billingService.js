import api, { cleanParams } from './api';

export const billingService = {
  async listInvoices(params = {}) {
    const { data } = await api.get('/api/invoices/', {
      params: cleanParams(params),
    });
    return data;
  },

  async getInvoice(invoiceId) {
    const { data } = await api.get(`/api/invoices/${invoiceId}`);
    return data;
  },

  async createInvoice(payload) {
    const { data } = await api.post('/api/invoices/', payload);
    return data;
  },

  async updateInvoice(invoiceId, payload) {
    const { data } = await api.put(`/api/invoices/${invoiceId}`, payload);
    return data;
  },

  async recordPayment(invoiceId, payload) {
    const { data } = await api.post(`/api/invoices/${invoiceId}/payments`, payload);
    return data;
  },

  async listPayments(params = {}) {
    const { data } = await api.get('/api/payments/', {
      params: cleanParams(params),
    });
    return data;
  },

  async getPayment(paymentId) {
    const { data } = await api.get(`/api/payments/${paymentId}`);
    return data;
  },
};
