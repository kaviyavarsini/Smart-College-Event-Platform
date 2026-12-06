import api from './api';

export const winnerService = {
  // Admin: View complete marks list entered by organizers for an event/competition
  getMarksOverview: async (eventId) => {
    const params = {};
    if (eventId) params.eventId = eventId;
    const response = await api.get('/admin/winners/marks-overview', { params });
    return response.data;
  },

  // Admin: Check currently published official winners
  getPublishedWinners: async (eventId) => {
    const params = {};
    if (eventId) params.eventId = eventId;
    const response = await api.get('/admin/winners/published', { params });
    return response.data;
  },

  // Admin: Publish official winners announcement & dispatch congratulation emails
  publishWinners: async ({ eventId, topCount, customWinners }) => {
    const response = await api.post(
      '/admin/winners/publish',
      {
        eventId: Number(eventId),
        topCount: topCount ? Number(topCount) : undefined,
        customWinners: customWinners || undefined,
      },
      { timeout: 60000 }
    );
    return response.data;
  },

  // Public / Student: View official published winners across all competitions or by event
  getPublicWinners: async (eventId) => {
    const params = {};
    if (eventId) params.eventId = eventId;
    const response = await api.get('/public/winners', { params });
    return response.data;
  },
};

export default winnerService;
