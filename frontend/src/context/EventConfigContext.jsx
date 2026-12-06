import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import userService from '../services/userService';

const DEFAULT_EVENT_CONFIG = {
  eventName: 'Smart College Event',
  eventDate: '2026-11-15',
  eventTime: '09:30 AM – 04:30 PM (IST)',
  reportingTime: '08:30 AM',
  venue: 'Main Auditorium & Computer Science Block',
  location: 'Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi – 626 124',
  description: 'National Level Intercollegiate Technical Symposium',
};

const EventConfigContext = createContext({
  eventConfig: DEFAULT_EVENT_CONFIG,
  eventName: DEFAULT_EVENT_CONFIG.eventName,
  eventDescription: DEFAULT_EVENT_CONFIG.description,
  loading: true,
  error: null,
  refreshEventConfig: async () => null,
  updateEventConfigState: () => {},
});

export const EventConfigProvider = ({ children }) => {
  const [eventConfig, setEventConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refreshEventConfig = useCallback(async () => {
    try {
      setError(null);
      const data = await userService.getIntercollegiateEvent();
      if (data) {
        setEventConfig(data);
      }
      return data;
    } catch (err) {
      console.error('Failed to fetch event configuration:', err);
      setError(err?.message || 'Failed to load event configuration.');
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const updateEventConfigState = useCallback((updated) => {
    if (updated) {
      setEventConfig(updated);
      setError(null);
    }
  }, []);

  useEffect(() => {
    refreshEventConfig();

    const handleWindowFocus = () => {
      refreshEventConfig();
    };
    window.addEventListener('focus', handleWindowFocus);
    return () => window.removeEventListener('focus', handleWindowFocus);
  }, [refreshEventConfig]);

  const eventName = eventConfig?.eventName?.trim() || DEFAULT_EVENT_CONFIG.eventName;
  const eventDescription = eventConfig?.description?.trim() || DEFAULT_EVENT_CONFIG.description;

  useEffect(() => {
    if (eventConfig?.eventName?.trim()) {
      document.title = `Smart College Event Platform | ${eventConfig.eventName.trim()}`;
    } else {
      document.title = 'Smart College Event Platform';
    }
  }, [eventConfig]);

  return (
    <EventConfigContext.Provider
      value={{
        eventConfig: eventConfig || DEFAULT_EVENT_CONFIG,
        eventName,
        eventDescription,
        loading,
        error,
        refreshEventConfig,
        updateEventConfigState,
      }}
    >
      {children}
    </EventConfigContext.Provider>
  );
};

export const useEventConfig = () => useContext(EventConfigContext);

export default EventConfigContext;
