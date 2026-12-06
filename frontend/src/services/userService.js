import api from './api';

const TOKEN_KEY = 'auth_token';
const USER_KEY = 'auth_user';
const ROLE_KEY = 'auth_role';

export const userService = {
  // ─── User Authentication ──────────────────────────────────────────────────

  register: async ({ name, email, password, confirmPassword }) => {
    const response = await api.post('/user/auth/register', {
      name,
      email,
      password,
      confirmPassword,
    });
    return response.data;
  },

  login: async ({ email, password }) => {
    const response = await api.post('/user/auth/login', { email, password });
    const data = response.data;

    if (data.token) {
      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(ROLE_KEY, data.role || 'ROLE_USER');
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

  // ─── Forgot Password (User) ───────────────────────────────────────────────

  sendForgotPasswordOtp: async (email) => {
    const response = await api.post('/user/auth/forgot-password/send-otp', { email });
    return response.data;
  },

  verifyForgotPasswordOtp: async (email, otp) => {
    const response = await api.post('/user/auth/forgot-password/verify-otp', { email, otp });
    return response.data;
  },

  resetPassword: async ({ email, otp, newPassword, confirmPassword }) => {
    const response = await api.post('/user/auth/forgot-password/reset-password', {
      email,
      otp,
      newPassword,
      confirmPassword,
    });
    return response.data;
  },

  // ─── Protected Routes ──────────────────────────────────────────────────────

  getProfile: async () => {
    const response = await api.get('/user/me');
    return response.data;
  },

  getEvents: async () => {
    const response = await api.get('/public/events');
    return response.data;
  },

  // ─── Public Endpoints (No Authentication Required) ─────────────────────────

  getPublicEvents: async () => {
    try {
      const response = await api.get('/public/events');
      return response.data;
    } catch (err) {
      // Fallback to /user/events if needed
      const fallback = await api.get('/user/events');
      return fallback.data;
    }
  },

  registerCollege: async (registrationData) => {
    const response = await api.post('/public/registrations', registrationData);
    return response.data;
  },

  registerBatchStudents: async (studentsList) => {
    const response = await api.post('/public/registrations/batch', studentsList);
    return response.data;
  },

  updateEventAssignments: async (assignmentsList) => {
    const response = await api.put('/public/registrations/assignments', assignmentsList);
    return response.data;
  },

  getRegistrationsByCollege: async (collegeRegistrationId) => {
    const response = await api.get(`/public/registrations/college/${collegeRegistrationId}`);
    return response.data;
  },

  checkEmailAvailability: async (email, collegeRegistrationId) => {
    const params = { email };
    if (collegeRegistrationId) {
      params.collegeRegistrationId = collegeRegistrationId;
    }
    const response = await api.get('/public/check-email', { params });
    return response.data;
  },

  checkCollegeAvailability: async (college, collegeRegistrationId) => {
    const params = { college };
    if (collegeRegistrationId) {
      params.collegeRegistrationId = collegeRegistrationId;
    }
    const response = await api.get('/public/check-college', { params });
    return response.data;
  },

  createPaymentOrder: async (data) => {
    const response = await api.post('/public/payment/create-order', data);
    return response.data;
  },

  verifyPayment: async (data) => {
    const response = await api.post('/public/payment/verify', data);
    return response.data;
  },

  getPaymentStatus: async (collegeRegistrationId) => {
    const response = await api.get(`/public/payment/status/${collegeRegistrationId}`);
    return response.data;
  },

  getLatestRegistration: async () => {
    const response = await api.get('/public/registrations/latest');
    return response.data;
  },

  getAllCollegeRegistrationIds: async () => {
    const response = await api.get('/public/registrations/colleges');
    return response.data;
  },

  updateLeaderEmail: async (data) => {
    const response = await api.put('/public/registrations/leader-email', data);
    return response.data;
  },

  updateStudentEmail: async (data) => {
    const response = await api.put('/public/registrations/student-email', data);
    return response.data;
  },

  getIntercollegiateEvent: async () => {
    const response = await api.get('/public/intercollegiate-event');
    return response.data;
  },
};

export default userService;
