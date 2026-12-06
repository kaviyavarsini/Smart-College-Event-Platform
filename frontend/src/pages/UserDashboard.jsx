import React, { useState, useEffect } from 'react';
import {
  FiCalendar,
  FiMapPin,
  FiClock,
  FiDollarSign,
  FiUsers,
  FiSearch,
  FiLoader,
  FiFilter,
} from 'react-icons/fi';
import userService from '../services/userService';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const UserDashboard = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const data = await userService.getEvents();
      setEvents(data);
    } catch (err) {
      console.error('Failed to fetch events:', err);
      setAlertMsg({ type: 'error', text: 'Failed to load events from backend server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const filteredEvents = events.filter((ev) => {
    const matchesSearch =
      ev.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ev.venue.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ev.description && ev.description.toLowerCase().includes(searchQuery.toLowerCase()));

    const normalizeCat = (c) => (c || '').toLowerCase().replace(/[\s-_]/g, '');
    const matchesCategory =
      categoryFilter === 'ALL' ||
      normalizeCat(ev.category) === normalizeCat(categoryFilter);

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="admin-page-container">
      {/* Header */}
      <div className="page-header-row-between">
        <div>
          <div className="page-header-badge">
            <FiCalendar />
            <span>Student Dashboard</span>
          </div>
          <h1 className="page-main-title">Upcoming Events</h1>
          <p className="page-main-subtitle">
            Explore all registered intercollegiate competitions, venues, and schedules.
          </p>
        </div>
      </div>

      {alertMsg.text && (
        <Alert
          type={alertMsg.type}
          message={alertMsg.text}
          onClose={() => setAlertMsg({ type: '', text: '' })}
        />
      )}

      {/* Filter Bar */}
      <div className="filter-search-card">
        <div className="search-input-wrapper">
          <FiSearch className="search-icon" />
          <input
            type="text"
            placeholder="Search participants"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="filter-search-input"
          />
        </div>

        <div className="filter-dropdown-wrapper">
          <FiFilter className="dropdown-icon" />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="filter-select-input"
          >
            <option value="ALL">All Categories</option>
            <option value="Technical">Technical</option>
            <option value="Non Technical">Non Technical</option>
          </select>
        </div>
      </div>

      {/* Events Grid / Card Layout */}
      {loading ? (
        <div className="page-loading-state">
          <FiLoader className="spin-icon" />
          <span>Loading event details from database...</span>
        </div>
      ) : filteredEvents.length > 0 ? (
        <div className="events-card-grid">
          {filteredEvents.map((ev) => (
            <div key={ev.id} className="event-display-card">
              <div className="event-card-top">
                <span className={`event-category-badge ${ev.category?.toLowerCase() === 'technical' ? 'cat-tech' : 'cat-non-tech'}`}>
                  {ev.category || 'Event'}
                </span>
              </div>

              <h2 className="event-card-title">{ev.name}</h2>
              <p className="event-card-desc">{ev.description || 'No description provided.'}</p>

              <div className="event-card-details">
                <div className="event-detail-item">
                  <FiMapPin className="detail-icon icon-cyan" />
                  <span>{ev.venue}</span>
                </div>
                <div className="event-detail-item">
                  <FiClock className="detail-icon icon-amber" />
                  <span>{ev.eventDate || 'Date TBA'}</span>
                </div>
                <div className="event-detail-item">
                  <FiDollarSign className="detail-icon icon-emerald" />
                  <span>Fee: ₹{ev.registrationFee}</span>
                </div>
                <div className="event-detail-item">
                  <FiUsers className="detail-icon icon-indigo" />
                  <span>Max: {ev.maxParticipants || 100} participants</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-events-state">
          <FiCalendar className="empty-icon" />
          <h3>No Events Found</h3>
          <p>There are no upcoming events matching your criteria at this time.</p>
        </div>
      )}
    </div>
  );
};

export default UserDashboard;
