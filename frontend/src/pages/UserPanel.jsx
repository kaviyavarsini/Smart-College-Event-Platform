import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiCalendar,
  FiMapPin,
  FiClock,
  FiUsers,
  FiSearch,
  FiLoader,
  FiFilter,
  FiAward,
  FiArrowRight,
  FiInfo,
  FiUserCheck,
  FiCheckCircle,
  FiLogIn,
  FiMessageSquare,
  FiCpu,
  FiBookOpen,
} from 'react-icons/fi';
import userService from '../services/userService';
import winnerService from '../services/winnerService';
import { useEventConfig } from '../context/EventConfigContext';
import Alert from '../components/Alert';
import ChatbotWidget from '../components/ChatbotWidget';
import EventChatbot from '../components/EventChatbot';
import '../styles/dashboard.css';

const UserPanel = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [winners, setWinners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const { eventName } = useEventConfig();
  // Per-event chatbot: { id, name } of the event currently being asked about
  const [activeChatEvent, setActiveChatEvent] = useState(null);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const [eventsData, winnersData] = await Promise.all([
        userService.getPublicEvents(),
        winnerService.getPublicWinners().catch(() => []),
      ]);
      setEvents(eventsData || []);
      setWinners(winnersData || []);
    } catch (err) {
      console.error('Failed to fetch public events:', err);
      setAlertMsg({ type: 'error', text: 'Failed to load events from backend server. Please refresh.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const filteredEvents = events.filter((ev) => {
    const matchesSearch =
      ev.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ev.venue?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ev.description && ev.description.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (ev.organizingStaffName && ev.organizingStaffName.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (ev.organizerName && ev.organizerName.toLowerCase().includes(searchQuery.toLowerCase()));

    const normalizeCat = (c) => (c || '').toLowerCase().replace(/[\s-_]/g, '');
    const matchesCategory =
      categoryFilter === 'ALL' ||
      normalizeCat(ev.category) === normalizeCat(categoryFilter);

    return matchesSearch && matchesCategory;
  });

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
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', color: 'var(--text-primary)', paddingBottom: '60px' }}>
      {/* Top Navbar */}
      <nav
        style={{
          background: 'var(--white)',
          borderBottom: '1px solid var(--border-light)',
          padding: '14px 28px',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 2px 10px rgba(27, 84, 181, 0.05)',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'var(--gradient-primary)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--white)',
              fontSize: '1.25rem',
              fontWeight: 800,
              boxShadow: '0 4px 12px rgba(27, 84, 181, 0.25)',
            }}
          >
            ⚡
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary-blue)', letterSpacing: '-0.01em' }}>
                {eventName}
              </span>
              <span
                style={{
                  fontSize: '0.72rem',
                  color: 'var(--primary-blue)',
                  padding: '2px 8px',
                  borderRadius: '9999px',
                  background: '#E8EEFB',
                  border: '1px solid var(--border-blue)',
                  fontWeight: 700,
                }}
              >
                Public Portal
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Smart College Event Platform
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Registered College Delegation Passes button (if already registered) */}
          {localStorage.getItem('registered_college_id') && (
            <button
              onClick={() => navigate('/registration-success')}
              style={{
                background: 'linear-gradient(135deg, #ECFDF5, #D1FAE5)',
                border: '1px solid #10B981',
                color: '#065F46',
                borderRadius: 'var(--radius-md)',
                padding: '8px 16px',
                fontSize: '0.85rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s',
                boxShadow: '0 2px 8px rgba(16, 185, 129, 0.2)',
              }}
              title="View your registered college delegation, passes & reminder"
            >
              <FiCheckCircle size={16} color="#059669" />
              <span>My Delegation Passes ({localStorage.getItem('registered_college_id')})</span>
            </button>
          )}

          {/* Official Winners Announcements button */}
          <button
            onClick={() => navigate('/winners')}
            style={{
              background: 'linear-gradient(135deg, #FEF3C7, #FDE68A)',
              border: '1px solid #FCD34D',
              color: '#92400E',
              borderRadius: 'var(--radius-md)',
              padding: '8px 16px',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s',
              boxShadow: '0 2px 8px rgba(217, 119, 6, 0.15)',
            }}
            title="View published competition winners"
          >
            <FiAward size={16} />
            <span>Winners Hall</span>
            {winners.length > 0 && (
              <span
                style={{
                  background: '#D97706',
                  color: '#ffffff',
                  padding: '1px 6px',
                  borderRadius: '10px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  marginLeft: '2px',
                }}
              >
                {winners.length}
              </span>
            )}
          </button>

          {/* TECHNOVA AI button */}
          <button
            onClick={() => document.getElementById('technova-chat-toggle-btn')?.click()}
            style={{
              background: '#E8EEFB',
              border: '1px solid var(--border-blue)',
              color: 'var(--primary-blue)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 16px',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s',
            }}
            title="Ask questions to AI Assistant"
          >
            <FiMessageSquare />
            <span>AI Assistant</span>
          </button>

          {/* Admin / Staff Login link */}
          <button
            onClick={() => navigate('/login')}
            style={{
              background: 'var(--white)',
              border: '1px solid #CBD5E1',
              color: 'var(--text-secondary)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 14px',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s',
            }}
            title="Admin & Staff Portal Login"
          >
            <FiLogIn />
            <span>Staff Portal</span>
          </button>
        </div>
      </nav>

      {/* Main Container */}
      <div style={{ maxWidth: '1240px', margin: '0 auto', padding: '32px 20px' }}>
        {/* Hero Card */}
        <section
          style={{
            background: 'var(--gradient-hero)',
            borderRadius: 'var(--radius-2xl)',
            padding: '40px 36px',
            marginBottom: '32px',
            boxShadow: '0 16px 36px rgba(27, 84, 181, 0.22)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '24px',
            position: 'relative',
            overflow: 'hidden',
            color: 'var(--white)',
          }}
        >
          <div style={{ maxWidth: '720px', zIndex: 1 }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.35)',
                color: 'var(--white)',
                borderRadius: '9999px',
                padding: '4px 14px',
                fontSize: '0.8rem',
                fontWeight: 700,
                marginBottom: '12px',
                backdropFilter: 'blur(6px)',
              }}
            >
              <span>{eventName} &bull; Official Intercollegiate Fest</span>
            </div>
            <h1 style={{ fontSize: '2.5rem', fontWeight: 800, margin: '0 0 12px 0', color: 'var(--white)', lineHeight: 1.2 }}>
              Available Event Catalog
            </h1>
            <p style={{ fontSize: '1.05rem', color: 'rgba(255, 255, 255, 0.92)', lineHeight: 1.6, margin: 0 }}>
              Browse all technical and non-technical competitions, schedules, venues, and coordinators.
              Registration is open to all colleges!
            </p>
          </div>

          <div
            style={{
              background: 'rgba(255, 255, 255, 0.18)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              borderRadius: 'var(--radius-xl)',
              padding: '24px 32px',
              textAlign: 'center',
              minWidth: '200px',
              zIndex: 1,
              backdropFilter: 'blur(8px)',
            }}
          >
            <div style={{ fontSize: '2.8rem', fontWeight: 900, color: 'var(--white)', lineHeight: 1 }}>
              {events.length}
            </div>
            <div style={{ fontSize: '0.88rem', color: 'rgba(255, 255, 255, 0.95)', fontWeight: 700, marginTop: '6px' }}>
              Competitions Live
            </div>
          </div>
        </section>

        {/* Official Winners Announced Banner */}
        {winners.length > 0 && (
          <div
            onClick={() => navigate('/winners')}
            style={{
              background: 'linear-gradient(135deg, #FEF9C3, #FEF08A)',
              border: '1px solid #FACC15',
              borderRadius: 'var(--radius-lg)',
              padding: '16px 24px',
              marginBottom: '28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
              cursor: 'pointer',
              boxShadow: '0 4px 14px rgba(202, 138, 4, 0.12)',
              transition: 'transform 0.2s',
            }}
            onMouseEnter={(e) => (e.currentTarget.style.transform = 'translateY(-2px)')}
            onMouseLeave={(e) => (e.currentTarget.style.transform = 'translateY(0)')}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '50%',
                  background: '#FDE047',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: '#854D0E',
                  fontSize: '1.4rem',
                }}
              >
                🏆
              </div>
              <div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#713F12' }}>
                  Official Competition Winners Announced!
                </div>
                <div style={{ fontSize: '0.85rem', color: '#854D0E' }}>
                  Official results and prize rankings are published for {winners.length} winning team(s).
                </div>
              </div>
            </div>

            <button
              type="button"
              style={{
                background: 'linear-gradient(135deg, #D97706, #B45309)',
                border: 'none',
                color: '#ffffff',
                padding: '9px 20px',
                borderRadius: 'var(--radius-md)',
                fontWeight: 700,
                fontSize: '0.88rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 3px 10px rgba(180, 83, 9, 0.25)',
              }}
            >
              <span>View Hall of Champions</span>
              <FiArrowRight />
            </button>
          </div>
        )}

        {alertMsg.text && (
          <div style={{ marginBottom: '24px' }}>
            <Alert
              type={alertMsg.type}
              message={alertMsg.text}
              onClose={() => setAlertMsg({ type: '', text: '' })}
            />
          </div>
        )}

        {/* Filter and Search Bar */}
        <div className="filter-search-card" style={{ marginBottom: '28px' }}>
          <div className="search-input-wrapper">
            <FiSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search event title, venue, coordinator..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input-box"
            />
          </div>

          <div className="filter-dropdown-wrapper">
            <FiFilter style={{ color: 'var(--primary-blue)' }} />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="filter-dropdown-select"
            >
              <option value="ALL">All Categories ({events.length})</option>
              <option value="Technical">Technical Competitions</option>
              <option value="Non Technical">Non-Technical Competitions</option>
            </select>
          </div>
        </div>

        {/* Section Title */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px', flexWrap: 'wrap', gap: '8px' }}>
          <h2 style={{ fontSize: '1.45rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <FiCalendar style={{ color: 'var(--primary-blue)' }} />
            <span>Complete Event List ({filteredEvents.length})</span>
          </h2>
          <span style={{ fontSize: '0.88rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {categoryFilter === 'ALL' ? 'Showing all events' : `${categoryFilter} events only`}
          </span>
        </div>

        {/* Events Cards Grid */}
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '60px 0', gap: '12px' }}>
            <FiLoader className="spin-icon" style={{ fontSize: '2.5rem', color: 'var(--primary-blue)' }} />
            <span style={{ fontSize: '1rem', color: 'var(--text-muted)', fontWeight: 600 }}>Loading events from server...</span>
          </div>
        ) : filteredEvents.length > 0 ? (
          <div className="events-card-grid">
            {filteredEvents.map((ev) => {
              const staffName = ev.organizingStaffName || ev.organizerName || 'Faculty Coordinator';
              const isTech = ev.category?.toLowerCase() === 'technical';

              return (
                <div key={ev.id} className="event-display-card">
                  <div>
                    <div className="event-card-top">
                      <span className={`event-category-badge ${isTech ? 'cat-tech' : 'cat-non-tech'}`}>
                        {ev.category || 'Event'}
                      </span>
                      <button
                        type="button"
                        onClick={() => setActiveChatEvent({ id: ev.id, name: ev.name })}
                        style={{
                          background: '#E8EEFB',
                          border: '1px solid var(--border-blue)',
                          color: 'var(--primary-blue)',
                          borderRadius: 'var(--radius-sm)',
                          padding: '4px 10px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          transition: 'all var(--transition-fast)',
                        }}
                        title={`Ask AI about ${ev.name}`}
                      >
                        <FiCpu size={12} />
                        <span>Ask AI</span>
                      </button>
                    </div>

                    <h3 className="event-card-title">{ev.name}</h3>
                    <p className="event-card-desc">
                      {ev.description || 'Intercollegiate competitive event for participating students.'}
                    </p>

                    <div className="event-card-details">
                      <div className="event-detail-item">
                        <FiMapPin className="detail-icon" style={{ color: 'var(--primary-blue)' }} />
                        <span><strong>Venue:</strong> {ev.venue || 'TBA'}</span>
                      </div>

                      <div className="event-detail-item">
                        <FiClock className="detail-icon" style={{ color: 'var(--secondary-blue)' }} />
                        <span><strong>Time:</strong> {ev.time || 'TBA'}</span>
                      </div>

                      <div className="event-detail-item">
                        <FiUsers className="detail-icon" style={{ color: 'var(--accent-cyan)' }} />
                        <span><strong>Max / College:</strong> {ev.maxParticipants ? `${ev.maxParticipants} students` : 'Open'}</span>
                      </div>

                      <div className="event-detail-item">
                        <FiUserCheck className="detail-icon" style={{ color: 'var(--accent-emerald)' }} />
                        <span><strong>Lead:</strong> {staffName}</span>
                      </div>
                    </div>

                    {/* Rules - No background color, cleanly aligned */}
                    {renderEventRules(ev.rules)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            style={{
              textAlign: 'center',
              padding: '60px 20px',
              background: 'var(--white)',
              borderRadius: 'var(--radius-xl)',
              border: '1px solid var(--border-light)',
            }}
          >
            <FiCalendar style={{ fontSize: '3rem', color: '#94A3B8', marginBottom: '12px' }} />
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)' }}>No Events Found</h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
              Try clearing your search query or selecting "All Categories".
            </p>
          </div>
        )}

        {/* ── College Registration CTA Banner ── */}
        <section
          style={{
            marginTop: '48px',
            background: 'var(--white)',
            border: '2px solid var(--border-blue)',
            borderRadius: 'var(--radius-2xl)',
            padding: '40px 32px',
            textAlign: 'center',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div
            style={{
              width: '60px',
              height: '60px',
              borderRadius: '18px',
              background: 'var(--gradient-primary)',
              color: 'var(--white)',
              fontSize: '1.75rem',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '16px',
              boxShadow: '0 6px 18px rgba(27, 84, 181, 0.28)',
            }}
          >
            🎓
          </div>
          {localStorage.getItem('registered_college_id') ? (
            <>
              <h2 style={{ fontSize: '2rem', fontWeight: 800, margin: '0 0 10px 0', color: '#059669' }}>
                ✓ College Delegation Registered!
              </h2>
              <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', maxWidth: '640px', margin: '0 auto 24px auto', lineHeight: 1.6 }}>
                Your college is registered under Registration ID <strong>{localStorage.getItem('registered_college_id')}</strong>. You can view your team members, assigned competitions, and event date countdown.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '14px', flexWrap: 'wrap' }}>
                <button
                  id="view-registration-btn"
                  onClick={() => navigate('/registration-success')}
                  className="submit-btn"
                  style={{
                    padding: '14px 36px',
                    fontSize: '1.05rem',
                    borderRadius: 'var(--radius-lg)',
                    background: 'linear-gradient(135deg, #10B981, #059669)',
                  }}
                >
                  <FiCheckCircle size={20} />
                  <span>View Registration & Passes</span>
                  <FiArrowRight size={18} />
                </button>
                <button
                  onClick={() => navigate('/college-registration')}
                  style={{
                    background: 'var(--white)',
                    border: '1px solid var(--border-blue)',
                    color: 'var(--primary-blue)',
                    padding: '14px 28px',
                    fontSize: '1rem',
                    fontWeight: 700,
                    borderRadius: 'var(--radius-lg)',
                    cursor: 'pointer',
                  }}
                >
                  Register Another College
                </button>
              </div>
            </>
          ) : (
            <>
              <h2 style={{ fontSize: '2rem', fontWeight: 800, margin: '0 0 10px 0', color: 'var(--primary-blue)' }}>
                Register Your College Delegation
              </h2>
              <p style={{ fontSize: '1.05rem', color: 'var(--text-secondary)', maxWidth: '640px', margin: '0 auto 24px auto', lineHeight: 1.6 }}>
                Enrolling students for {eventName}? Complete the college delegation form to assign students to events and obtain entry passes.
              </p>
              <button
                id="college-registration-btn"
                onClick={() => navigate('/college-registration')}
                className="submit-btn"
                style={{
                  padding: '14px 40px',
                  fontSize: '1.1rem',
                  borderRadius: 'var(--radius-lg)',
                }}
              >
                <FiAward size={20} />
                <span>Begin College Registration</span>
                <FiArrowRight size={18} />
              </button>
            </>
          )}
        </section>
      </div>

      {/* TECHNOVA RAG Floating Chatbot Assistant (global) */}
      <ChatbotWidget />

      {/* Per-Event AI Chatbot */}
      {activeChatEvent && (
        <EventChatbot
          eventId={activeChatEvent.id}
          eventName={activeChatEvent.name}
          onClose={() => setActiveChatEvent(null)}
        />
      )}
    </div>
  );
};

export default UserPanel;
