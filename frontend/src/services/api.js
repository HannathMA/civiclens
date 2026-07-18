import axios from 'axios';
import useAuthStore from '../store/authStore';

const api = axios.create({
  baseURL: '/api',
  timeout: 30000,
});

// Attach JWT token to every request
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auto-logout on 401
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const authApi = {
  sendOtp:   (phone)            => api.post('/auth/send-otp', { phone }),
  verifyOtp: (phone, otp, name) => api.post('/auth/verify-otp', { phone, otp, name }),
  getMe:     ()                 => api.get('/auth/me'),
  register:  (data)             => api.post('/auth/register', data),
  updateProfile: (data)         => api.patch('/auth/me', data),
};

export const reportApi = {
  create:    (formData)       => api.post('/reports', formData, { headers: { 'Content-Type': 'multipart/form-data' } }),
  getMine:   (params)         => api.get('/reports/mine', { params }),
  getById:   (id)             => api.get(`/reports/${id}`),
  getMap:    (bounds)         => api.get('/reports/public-map', { params: bounds }),
  updateStatus: (id, status, notes) => api.patch(`/reports/${id}/status`, { status, notes }),
};

export const authorityApi = {
  getAll:    ()               => api.get('/authorities'),
  getById:   (id)             => api.get(`/authorities/${id}`),
};

export const dashboardApi = {
  getReports:    (params)     => api.get('/dashboard/reports', { params }),
  getAnalytics:  ()           => api.get('/dashboard/analytics'),
  getModeration: ()           => api.get('/dashboard/moderation'),
};

export default api;
