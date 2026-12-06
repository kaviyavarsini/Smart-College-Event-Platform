import api from './api';

export const attendanceService = {
  /**
   * Scans and verifies participant's QR code token.
   * Sends scanned token and optional eventId to Spring Boot backend.
   */
  scanAttendance: async ({ token, eventId = null }) => {
    const payload = { token: token.trim() };
    if (eventId) payload.eventId = eventId;
    const response = await api.post('/organizer/attendance/scan', payload);
    return response.data;
  },

  /**
   * Fetches attendance records and summary statistics for organizer's events.
   */
  getAttendanceList: async ({ eventId = null, search = '', status = 'ALL' } = {}) => {
    const params = {};
    if (eventId && eventId !== 'ALL') params.eventId = eventId;
    if (search) params.search = search;
    if (status && status !== 'ALL') params.status = status;

    const response = await api.get('/organizer/attendance/list', { params });
    return response.data;
  },

  /**
   * Fetches the organizer's assigned events.
   */
  getMyEvents: async () => {
    const response = await api.get('/organizer/attendance/events');
    return response.data || [];
  },

  /**
   * Helper URL to view or download a participant's QR code image.
   */
  getQrCodeUrl: (token) => {
    return `http://localhost:8081/api/public/attendance/qr/${encodeURIComponent(token)}`;
  },

  /**
   * Dispatches individual competition QR pass email for a specific student registration.
   */
  sendQrEmailForRegistration: async (registrationId) => {
    const response = await api.post(`/public/attendance/send-qr/registration/${registrationId}`);
    return response.data;
  },

  /**
   * Dispatches distinct QR pass emails for every competition to all participants of a college delegation.
   */
  sendQrEmailsForCollege: async (collegeRegistrationId) => {
    const response = await api.post(`/public/attendance/send-qr/delegation/${encodeURIComponent(collegeRegistrationId)}`);
    return response.data;
  },

  /**
   * Dispatches distinct QR pass emails for all competitions registered under a student's email.
   */
  sendQrEmailsForStudent: async (email) => {
    const response = await api.post('/public/attendance/send-qr/student', null, {
      params: { email: email.trim() }
    });
    return response.data;
  },
};

export default attendanceService;
