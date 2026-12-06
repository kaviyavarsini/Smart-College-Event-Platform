import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:8081/api',
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// Request interceptor to attach JWT Bearer token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('auth_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle 401 / 403 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && (error.response.status === 401 || error.response.status === 403)) {
      const url = error.config?.url || '';
      const isPublicOrAuth =
        url.includes('/public/') ||
        url.includes('/user/events') ||
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/admin/login') ||
        url.includes('/auth/admin/verify-otp') ||
        url.includes('/organizer/auth/login') ||
        url.includes('/organizer/auth/verify-otp');

      if (!isPublicOrAuth) {
        // Clean up expired or unauthorized session
        const currentRole = localStorage.getItem('auth_role');
        localStorage.removeItem('auth_token');
        localStorage.removeItem('auth_user');
        localStorage.removeItem('auth_role');

        const loginRedirect = currentRole === 'ROLE_ORGANIZER' ? '/organizer/login' : '/login';
        if (window.location.pathname !== loginRedirect) {
          window.location.href = loginRedirect;
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
