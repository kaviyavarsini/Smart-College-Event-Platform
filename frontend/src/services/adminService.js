import api from './api';

export const adminService = {
  // Dashboard Analytics
  getDashboardStats: async () => {
    const response = await api.get('/admin/dashboard/stats');
    return response.data;
  },

  getDashboardSummary: async () => {
    const response = await api.get('/admin/dashboard/summary');
    return response.data;
  },

  // Staff Management
  getAllStaff: async () => {
    const response = await api.get('/admin/staff');
    return response.data;
  },

  addStaff: async (staffData) => {
    const response = await api.post('/admin/staff', staffData);
    return response.data;
  },

  deleteStaff: async (id) => {
    const response = await api.delete(`/admin/staff/${id}`);
    return response.data;
  },

  // Events
  getAllEvents: async () => {
    const response = await api.get('/admin/events');
    return response.data;
  },

  getEvents: async () => {
    const response = await api.get('/admin/events');
    return response.data;
  },

  createEvent: async (eventData) => {
    const response = await api.post('/admin/events', eventData);
    return response.data;
  },

  deleteEvent: async (id) => {
    const response = await api.delete(`/admin/events/${id}`);
    return response.data;
  },

  getEventRegistrations: async (eventId) => {
    const response = await api.get(`/admin/events/${eventId}/registrations`);
    return response.data;
  },

  getEventsExport: async () => {
    const response = await api.get('/admin/events/export', {
      responseType: 'blob',
    });
    return response.data;
  },

  // Staff Assignments
  getAllAssignments: async () => {
    const response = await api.get('/admin/assignments');
    return response.data;
  },

  assignStaff: async ({ staffId, eventId, role }) => {
    const response = await api.post('/admin/assignments', {
      staffId: Number(staffId),
      eventId: Number(eventId),
      role: role || 'Event Coordinator',
    });
    return response.data;
  },

  removeAssignment: async (id) => {
    const response = await api.delete(`/admin/assignments/${id}`);
    return response.data;
  },

  // Student Registrations
  getRegistrations: async ({ search = '', eventName = '' } = {}) => {
    const params = {};
    if (search) params.search = search;
    if (eventName && eventName !== 'ALL') params.eventName = eventName;

    const response = await api.get('/admin/registrations', { params });
    return response.data;
  },

  getRegistrationsExport: async ({ search = '', eventName = '' } = {}) => {
    const params = {};
    if (search) params.search = search;
    if (eventName && eventName !== 'ALL') params.eventName = eventName;

    const response = await api.get('/admin/registrations/export', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },

  // ── Lot Management ──────────────────────────────────────────────────────
  /**
   * Upload an Excel file containing lot names.
   * @param {File} file - the xlsx/xls file selected by the admin
   */
  importLotNames: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/admin/lots/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  /** Returns all lots (available + assigned) ordered by id. */
  getAllLots: async () => {
    const response = await api.get('/admin/lots');
    return response.data;
  },

  /** Returns { total, assigned, available } counts. */
  getLotSummary: async () => {
    const response = await api.get('/admin/lots/summary');
    return response.data;
  },

  /** Deletes an unassigned lot by id. */
  deleteLot: async (id) => {
    const response = await api.delete(`/admin/lots/${id}`);
    return response.data;
  },

  /** Deletes all lot names if none are assigned. */
  deleteAllLots: async () => {
    const response = await api.delete('/admin/lots');
    return response.data;
  },

  /** Intercollegiate Event Settings (Name, Date, Time, Venue) */
  getIntercollegiateEvent: async () => {
    try {
      const response = await api.get('/admin/intercollegiate-event');
      return response.data;
    } catch (e) {
      const fallback = await api.get('/public/intercollegiate-event');
      return fallback.data;
    }
  },

  updateIntercollegiateEvent: async (eventData) => {
    try {
      const response = await api.put('/admin/intercollegiate-event', eventData);
      return response.data;
    } catch (e) {
      const fallback = await api.put('/public/intercollegiate-event', eventData);
      return fallback.data;
    }
  },
};

export default adminService;
