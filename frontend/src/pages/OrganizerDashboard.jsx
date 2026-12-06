import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiCalendar,
  FiAward,
  FiUsers,
  FiPlus,
  FiLoader,
  FiRefreshCw,
  FiCheckCircle,
  FiMapPin,
  FiClock,
  FiSearch,
  FiFileText,
  FiUser,
  FiEdit2,
  FiCamera,
  FiBookOpen,
  FiX,
} from 'react-icons/fi';
import organizerService from '../services/organizerService';
import authService from '../services/authService';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const OrganizerDashboard = () => {
  const navigate = useNavigate();
  const [allEvents, setAllEvents] = useState([]);
  const [myEvents, setMyEvents] = useState([]);
  const [assignedEvents, setAssignedEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'my' | 'assigned'
  const [searchQuery, setSearchQuery] = useState('');
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  const currentUser = authService.getCurrentUser();

  const fetchDashboardData = async () => {
    setLoading(true);
    setAlertMsg({ type: '', text: '' });
    try {
      const [allEventsData, myEventsData, assignedEventsData] = await Promise.all([
        organizerService.getAllEvents().catch(() => []),
        organizerService.getMyEvents().catch(() => []),
        organizerService.getAssignedEvents().catch(() => []),
      ]);

      setAllEvents(allEventsData || []);
      setMyEvents(myEventsData || []);
      setAssignedEvents(assignedEventsData || []);
    } catch (error) {
      console.error('Failed to load organizer events', error);
      setAlertMsg({ type: 'error', text: 'Failed to load events from the server.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Compute displayed events based on active tab and search
  const displayedEvents = (() => {
    let list = [];
    if (activeTab === 'my') list = myEvents;
    else if (activeTab === 'assigned') list = assignedEvents;
    else list = allEvents;

    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter(
      (ev) =>
        ev.name?.toLowerCase().includes(q) ||
        ev.venue?.toLowerCase().includes(q) ||
        ev.organizingStaffName?.toLowerCase().includes(q) ||
        ev.organizerName?.toLowerCase().includes(q) ||
        ev.description?.toLowerCase().includes(q)
    );
  })();

  // Helper to cleanly parse and render event rules with zero background and aligned list
  const renderEventRules = (rulesText) => {
    if (!rulesText || !rulesText.trim()) return null;

    let rulesList = [];
    if (rulesText.includes('\n')) {
      rulesList = rulesText
        .split(/\r?\n/)
        .map((r) => r.trim())
        .filter(Boolean);
    } else if (/\b\d+[\.\)]\s+/.test(rulesText)) {
      rulesList = rulesText
        .split(/(?=\b\d+[\.\)]\s+)/)
        .map((r) => r.trim())
        .filter(Boolean);
    } else if (rulesText.includes(';') && rulesText.split(';').filter((r) => r.trim()).length > 1) {
      rulesList = rulesText
        .split(';')
        .map((r) => r.trim())
        .filter(Boolean);
    } else {
      rulesList = [rulesText.trim()];
    }

    if (rulesList.length === 0) return null;

    return (
      <div className="event-rules-container">
        <div className="event-rules-title">
          <FiBookOpen className="event-rules-title-icon" />
          <span>Rules & Guidelines</span>
        </div>
        <ul className="event-rules-list">
          {rulesList.map((rule, idx) => {
            const cleanedRule = rule.replace(/^(\d+[\.\)]|[-•*])\s*/, '').trim();
            return (
              <li key={idx} className="event-rule-item">
                <span className="event-rule-bullet" />
                <span className="event-rule-text">{cleanedRule || rule}</span>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  return (
    <div className="dashboard-view-container">
      {/* Hero Welcome Banner */}
      <section className="dash-hero-card">
        <div
          className="hero-glow-blob"
          style={{
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.25), transparent 70%)',
          }}
        ></div>
        <div className="hero-text-content">
          <div
            className="hero-badge"
            style={{
              background: 'rgba(16, 185, 129, 0.15)',
              borderColor: 'rgba(16, 185, 129, 0.3)',
              color: '#34d399',
            }}
          >
            <FiCheckCircle />
            <span>Organizer Console</span>
          </div>
          <h1 className="dash-hero-title">
            Welcome, {currentUser?.name || 'Organizer'}!
          </h1>
          <p className="dash-hero-subtitle">
            Manage your intercollegiate competitions, review event specifications, and publish new college events.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '12px', zIndex: 1 }}>
          <button
            onClick={() => navigate('/organizer/attendance')}
            className="admin-primary-btn btn-sm-auto"
            id="organizer-qr-attendance-btn"
            style={{
              background: 'linear-gradient(135deg, #06b6d4, #3b82f6)',
              borderColor: '#06b6d4',
              boxShadow: '0 4px 14px rgba(6, 182, 212, 0.3)',
            }}
          >
            <FiCamera />
            <span>QR Attendance</span>
          </button>
          <button
            onClick={() => navigate('/organizer/publish-event')}
            className="admin-primary-btn btn-sm-auto"
            id="organizer-publish-event-btn"
            style={{
              background: 'linear-gradient(135deg, #10b981, #059669)',
              borderColor: '#10b981',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
            }}
          >
            <FiPlus />
            <span>Publish Event</span>
          </button>
          <button
            onClick={fetchDashboardData}
            className="refresh-stats-btn"
            title="Refresh Events"
            disabled={loading}
          >
            <FiRefreshCw className={loading ? 'spin-icon' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </section>

      {alertMsg.text && (
        <Alert
          type={alertMsg.type}
          message={alertMsg.text}
          onClose={() => setAlertMsg({ type: '', text: '' })}
        />
      )}

      {/* 3 Metric Cards */}
      <section className="stats-metric-grid">
        {/* 1. My Created Events */}
        <div className="metric-card card-gradient-emerald">
          <div className="metric-card-header">
            <div className="metric-icon-box icon-emerald">
              <FiCalendar />
            </div>
            <span className="metric-tag tag-emerald">Published By You</span>
          </div>
          <div className="metric-card-body">
            <span className="metric-title">My Published Events</span>
            <div className="metric-value" id="stat-my-events">
              {loading ? <FiLoader className="spin-icon" /> : myEvents.length}
            </div>
            <span className="metric-hint">Events created & managed by your account</span>
          </div>
        </div>

        {/* 2. Assigned Events */}
        <div className="metric-card card-gradient-cyan">
          <div className="metric-card-header">
            <div className="metric-icon-box icon-cyan">
              <FiAward />
            </div>
            <span
              className="metric-tag"
              style={{
                background: 'rgba(6, 182, 212, 0.15)',
                color: '#06b6d4',
                border: '1px solid rgba(6, 182, 212, 0.3)',
              }}
            >
              Coordinated
            </span>
          </div>
          <div className="metric-card-body">
            <span className="metric-title">Assigned Events</span>
            <div className="metric-value" id="stat-assigned-events">
              {loading ? <FiLoader className="spin-icon" /> : assignedEvents.length}
            </div>
            <span className="metric-hint">Faculty coordinator assignments</span>
          </div>
        </div>

        {/* 3. Total Managed Events */}
        <div className="metric-card card-gradient-indigo">
          <div className="metric-card-header">
            <div className="metric-icon-box icon-indigo">
              <FiUsers />
            </div>
            <span
              className="metric-tag"
              style={{
                background: 'rgba(99, 102, 241, 0.15)',
                color: '#818cf8',
                border: '1px solid rgba(99, 102, 241, 0.3)',
              }}
            >
              System Wide
            </span>
          </div>
          <div className="metric-card-body">
            <span className="metric-title">Total In-Scope Events</span>
            <div className="metric-value">
              {loading ? <FiLoader className="spin-icon" /> : allEvents.length}
            </div>
            <span className="metric-hint">Total platform event volume</span>
          </div>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div className="filter-search-card">
        <div className="search-input-wrapper">
          <FiSearch className="search-icon" />
          <input
            type="text"
            placeholder="Search events by title, description, or venue..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="filter-search-input"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              title="Clear search"
            >
              <FiX />
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            type="button"
            className={activeTab === 'all' ? 'admin-primary-btn btn-sm-auto' : 'admin-secondary-btn btn-sm-auto'}
            onClick={() => setActiveTab('all')}
          >
            All Events ({allEvents.length})
          </button>
          <button
            type="button"
            className={activeTab === 'my' ? 'admin-primary-btn btn-sm-auto' : 'admin-secondary-btn btn-sm-auto'}
            onClick={() => setActiveTab('my')}
          >
            My Events ({myEvents.length})
          </button>
          <button
            type="button"
            className={activeTab === 'assigned' ? 'admin-primary-btn btn-sm-auto' : 'admin-secondary-btn btn-sm-auto'}
            onClick={() => setActiveTab('assigned')}
          >
            Assigned ({assignedEvents.length})
          </button>
        </div>
      </div>

      {/* Events Grid Layout */}
      {loading ? (
        <div className="page-loading-state">
          <FiLoader className="spin-icon" />
          <span>Loading events...</span>
        </div>
      ) : displayedEvents.length > 0 ? (
        <div className="events-card-grid">
          {displayedEvents.map((ev) => {
            const isMine = myEvents.some((m) => m.id === ev.id);
            const isAssigned = assignedEvents.some((a) => a.id === ev.id);
            const staffName = ev.organizingStaffName || ev.organizerName || currentUser?.name || 'Staff Coordinator';

            const badgeText = isMine ? 'Published by Me' : isAssigned ? 'Assigned Staff' : 'College Event';
            const badgeBg = isMine
              ? 'rgba(16, 185, 129, 0.15)'
              : isAssigned
                ? 'rgba(6, 182, 212, 0.15)'
                : 'rgba(99, 102, 241, 0.15)';
            const badgeColor = isMine ? '#34d399' : isAssigned ? '#22d3ee' : '#818cf8';
            const badgeBorder = isMine
              ? '1px solid rgba(16, 185, 129, 0.3)'
              : isAssigned
                ? '1px solid rgba(6, 182, 212, 0.3)'
                : '1px solid rgba(99, 102, 241, 0.3)';

            return (
              <div key={ev.id} className="event-display-card">
                <div className="event-card-top">
                  <span
                    className="event-category-badge"
                    style={{
                      background: badgeBg,
                      color: badgeColor,
                      border: badgeBorder,
                    }}
                  >
                    {badgeText}
                  </span>
                </div>

                {/* 1. Event Name */}
                <h2 className="event-card-title">{ev.name}</h2>

                {/* 5. Description */}
                <p className="event-card-desc">{ev.description || 'No description provided.'}</p>

                <div className="event-card-details">
                  {/* 2. Event Time */}
                  <div className="event-detail-item">
                    <FiClock className="detail-icon icon-amber" />
                    <span><strong>Time:</strong> {ev.time || 'TBA'}</span>
                  </div>

                  {/* 3. Venue */}
                  <div className="event-detail-item">
                    <FiMapPin className="detail-icon icon-cyan" />
                    <span><strong>Venue:</strong> {ev.venue}</span>
                  </div>

                  {/* 4. Maximum Participants per College */}
                  <div className="event-detail-item">
                    <FiUsers className="detail-icon icon-indigo" />
                    <span><strong>Max Students / College:</strong> {ev.maxParticipants ? `${ev.maxParticipants} students` : 'Open'}</span>
                  </div>

                  {/* 7. Organizing Staff Name */}
                  <div className="event-detail-item">
                    <FiUser className="detail-icon icon-emerald" />
                    <span><strong>Organizing Staff:</strong> {staffName}</span>
                  </div>
                </div>

                {/* 6. Rules - No background color, cleanly aligned */}
                {renderEventRules(ev.rules)}

                {/* Edit / Publish Action Button */}
                {(isMine || isAssigned) && (
                  <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="button"
                      onClick={() => navigate('/organizer/publish-event', { state: { eventId: ev.id } })}
                      className="admin-secondary-btn btn-sm-auto"
                      style={{
                        fontSize: '0.82rem',
                        padding: '6px 14px',
                        color: '#34d399',
                        borderColor: 'rgba(16, 185, 129, 0.4)',
                        background: 'rgba(16, 185, 129, 0.1)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: 'pointer',
                      }}
                    >
                      <FiEdit2 size={13} />
                      <span>{isMine ? 'Edit Event' : 'Publish Details'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="empty-events-state">
          <FiCalendar className="empty-icon" />
          <h3>No Events Found</h3>
          <p>You haven't published or been assigned to any events matching your criteria.</p>
          <button
            onClick={() => navigate('/organizer/publish-event')}
            className="admin-primary-btn btn-sm-auto"
            style={{
              marginTop: '16px',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              borderColor: '#10b981',
            }}
          >
            <FiPlus />
            <span>Publish First Event</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default OrganizerDashboard;
