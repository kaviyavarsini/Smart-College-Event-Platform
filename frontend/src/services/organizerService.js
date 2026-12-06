import api from './api';

export const organizerService = {
  // Get events created by the logged-in organizer
  getMyEvents: async () => {
    const response = await api.get('/organizer/events/my-events');
    return response.data;
  },

  // Get events assigned to the logged-in organizer (via Admin → Assign Staff)
  getAssignedEvents: async () => {
    const response = await api.get('/organizer/events/assigned-events');
    return response.data;
  },

  // Get all system-wide events (unfiltered); GET allowed for ROLE_ORGANIZER via SecurityConfig
  getAllEvents: async () => {
    const response = await api.get('/admin/events');
    return response.data;
  },

  /**
   * Publish (fill details into) an event that the organizer is assigned to.
   * Backend enforces: organizer must be in staff_event_assignments for eventId.
   * Returns HTTP 200 on success, HTTP 403 if not authorized.
   */
  publishAssignedEvent: async (eventId, eventData) => {
    const response = await api.put(`/organizer/events/${eventId}/publish`, eventData);
    return response.data;
  },

  // Legacy: create a brand-new event (kept for backward compatibility)
  createEvent: async (eventData) => {
    const response = await api.post('/organizer/events/create', eventData);
    return response.data;
  },

  // Get participants registered for events assigned to/managed by the logged-in organizer
  getParticipants: async ({ search = '', eventName = 'ALL' } = {}) => {
    const params = {};
    if (search) params.search = search;
    if (eventName && eventName !== 'ALL') params.eventName = eventName;
    const response = await api.get('/organizer/participants', { params });
    const realData = response.data;

    if (!Array.isArray(realData)) {
      return [];
    }

    return realData.map((reg) => ({
      id: reg.id,
      studentName: reg.studentName,
      collegeName: reg.college,
      department: reg.department,
      rollNumber: reg.rollNumber,
      lotName: reg.lotName || '-',
      attendanceStatus: reg.attendanceStatus || 'Absent',
      eventName: reg.eventName || reg.competition || '-',
      mark: reg.mark !== undefined && reg.mark !== null ? reg.mark : null,
      eventId: reg.eventId || null,
      email: reg.email,
      phone: reg.phone,
      foodType: reg.foodType,
      registrationFee: reg.registrationFee,
      collegeRegistrationId: reg.collegeRegistrationId,
      registeredAt: reg.registeredAt,
      paymentStatus: reg.paymentStatus,
    }));
  },

  // Save/update attendance status for a student in a specific event
  updateAttendance: async ({ studentRegistrationId, eventId, eventName, attendanceStatus }) => {
    const response = await api.post('/organizer/participants/attendance', {
      studentRegistrationId,
      eventId,
      eventName,
      attendanceStatus,
    });
    return response.data;
  },

  // Save/update mark for a student in a specific event
  saveMark: async ({ studentRegistrationId, eventId, eventName, mark }) => {
    const response = await api.post('/organizer/participants/mark', {
      studentRegistrationId,
      eventId,
      eventName,
      mark: Number(mark),
    });
    return response.data;
  },

  // Get participants grouped into LOTs in natural LOT order for a competition, with attendance & winner ranks
  getCompetitionLotGroups: async ({ eventId, eventName } = {}) => {
    const params = {};
    if (eventId) params.eventId = eventId;
    if (eventName && eventName !== 'ALL') params.eventName = eventName;
    const response = await api.get('/organizer/participants/lot-groups', { params });
    return response.data;
  },

  // Save/update mark for an entire LOT in a competition (applies to all members of that LOT)
  saveLotMark: async ({ lotName, eventId, eventName, mark }) => {
    const response = await api.post('/organizer/participants/lot-mark', {
      lotName,
      eventId,
      eventName,
      mark: Number(mark),
    });
    return response.data;
  },
};

export default organizerService;
