import api from './api';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';
const ROLE_KEY = 'auth_role';

export const authService = {
  // ─── Admin 2-Step Login ────────────────────────────────────────────────────

  // Step 1: Validate credentials → send OTP to admin email
  adminSendLoginOtp: async ({ email, password }) => {
    const response = await api.post('/auth/admin/login', { email, password });
    return response.data; // { message, success }
  },

  // Step 2: Verify OTP → receive JWT token
  adminVerifyLoginOtp: async ({ email, otp }) => {
    const response = await api.post('/auth/admin/verify-otp', { email, otp });
    const data = response.data;

    if (data.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(ROLE_KEY, data.role || 'ROLE_ADMIN');
      localStorage.setItem(
        USER_KEY,
        JSON.stringify({
          id: data.id,
          name: data.name,
          email: data.email,
          role: data.role,
        })
      );
    }
    return data;
  },

  // ─── Organizer 2-Step Login ────────────────────────────────────────────────
  
  organizerSendLoginOtp: async ({ email, password }) => {
    const response = await api.post('/organizer/auth/login', { email, password });
    return response.data;
  },

  organizerVerifyLoginOtp: async ({ email, otp }) => {
    const response = await api.post('/organizer/auth/verify-otp', { email, otp });
    const data = response.data;

    if (data.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(ROLE_KEY, data.role || 'ROLE_ORGANIZER');
      localStorage.setItem(
        USER_KEY,
        JSON.stringify({
          id: data.id,
          name: data.name,
          email: data.email,
          role: data.role,
        })
      );
    }
    return data;
  },

  // ─── Organizer Registration ───────────────────────────────────────────────

  organizerRegister: async ({ name, email, password, confirmPassword }) => {
    const response = await api.post('/organizer/auth/register', {
      name,
      email,
      password,
      confirmPassword,
    });
    return response.data;
  },

  // ─── Forgot Password (Organizer) ──────────────────────────────────────────

  organizerSendForgotPasswordOtp: async (email) => {
    const response = await api.post('/organizer/auth/forgot-password/send-otp', { email });
    return response.data;
  },

  organizerVerifyForgotPasswordOtp: async (email, otp) => {
    const response = await api.post('/organizer/auth/forgot-password/verify-otp', { email, otp });
    return response.data;
  },

  organizerResetPassword: async ({ email, otp, newPassword, confirmPassword }) => {
    const response = await api.post('/organizer/auth/forgot-password/reset-password', {
      email,
      otp,
      newPassword,
      confirmPassword,
    });
    return response.data;
  },

  // ─── Forgot Password (Admin) ──────────────────────────────────────────────

  sendForgotPasswordOtp: async (email) => {
    const response = await api.post('/auth/forgot-password/send-otp', { email });
    return response.data;
  },

  verifyOtp: async (email, otp) => {
    const response = await api.post('/auth/forgot-password/verify-otp', { email, otp });
    return response.data;
  },

  resetPassword: async ({ email, otp, newPassword, confirmPassword }) => {
    const response = await api.post('/auth/forgot-password/reset-password', {
      email,
      otp,
      newPassword,
      confirmPassword,
    });
    return response.data;
  },

  // ─── Session Helpers ──────────────────────────────────────────────────────

  logout: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem(ROLE_KEY);
  },

  getCurrentUser: () => {
    try {
      const user = localStorage.getItem(USER_KEY);
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  },

  // Legacy alias used in existing components
  getCurrentAdmin: () => {
    try {
      const user = localStorage.getItem(USER_KEY);
      return user ? JSON.parse(user) : null;
    } catch {
      return null;
    }
  },

  getToken: () => localStorage.getItem(TOKEN_KEY),

  getRole: () => localStorage.getItem(ROLE_KEY),

  isAuthenticated: () => {
    const token = localStorage.getItem(TOKEN_KEY);
    const user = localStorage.getItem(USER_KEY);
    return Boolean(token && user);
  },

  isAdmin: () => localStorage.getItem(ROLE_KEY) === 'ROLE_ADMIN',

  isOrganizer: () => localStorage.getItem(ROLE_KEY) === 'ROLE_ORGANIZER',

  // Fetch live profile from backend
  getProfile: async () => {
    const role = localStorage.getItem(ROLE_KEY);
    const endpoint = role === 'ROLE_ORGANIZER' ? '/organizer/me' : '/auth/me';
    const response = await api.get(endpoint);
    return response.data;
  },
};

export default authService;

