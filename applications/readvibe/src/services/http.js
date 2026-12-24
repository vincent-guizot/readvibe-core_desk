import axios from 'axios';
import { ApiError } from './api-error';
import { readSession } from './session';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3360';

export const http = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 15000,
});

http.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const { token } = readSession();
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

http.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const status = error.response ? error.response.status : 500;
    const data = error.response ? error.response.data : null;
    const requiresLogin = status === 401 && !error.config?.url?.endsWith('/auth/login');
    const message = requiresLogin ? 'Please sign in to continue.' : data?.message || error.message || 'Terjadi kesalahan jaringan atau server';
    if (requiresLogin && typeof window !== 'undefined') {
      const { token } = readSession();
      if (token && error.config?.headers?.Authorization === `Bearer ${token}`) {
        window.dispatchEvent(new Event('readvibe:session-expired'));
      }
    }
    const errorCode = data?.error?.code || data?.errorCode || 'API_ERROR';
    return Promise.reject(new ApiError(message, status, errorCode, data?.error?.details || data?.details));
  }
);

export default http;
