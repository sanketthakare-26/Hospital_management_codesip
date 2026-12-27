import api from './api';

export const authService = {
  async login({ username, password }) {
    const { data } = await api.post('/api/auth/login', {
      username: username.trim(),
      password,
    });
    return data;
  },

  async me() {
    const { data } = await api.get('/api/auth/me');
    return data;
  },
};
