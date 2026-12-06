import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiAward,
  FiBookOpen,
  FiCalendar,
  FiMapPin,
  FiClock,
  FiUsers,
  FiArrowLeft,
  FiLoader,
  FiRefreshCw,
  FiCheckCircle,
} from 'react-icons/fi';
import winnerService from '../services/winnerService';
import userService from '../services/userService';
import { useEventConfig } from '../context/EventConfigContext';
import '../styles/dashboard.css';

const PublicWinnersView = () => {
  const navigate = useNavigate();
  const [winners, setWinners] = useState([]);
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const { eventName } = useEventConfig();

  const fetchData = async () => {
    setLoading(true);
    try {
      const [winnersData, eventsData] = await Promise.all([
        winnerService.getPublicWinners(),
        userService.getPublicEvents().catch(() => []),
      ]);
      setWinners(winnersData || []);
      setEvents(eventsData || []);
    } catch (err) {
      console.error('Failed to load published winners:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Filter winners by selected competition
  const filteredWinners = React.useMemo(() => {
    if (selectedEventId === 'ALL') return winners;
    return winners.filter((w) => w.eventId === Number(selectedEventId));
  }, [winners, selectedEventId]);

  // Group winners by event
  const winnersByEvent = React.useMemo(() => {
    const map = new Map();
    filteredWinners.forEach((w) => {
      const evKey = w.eventId || w.eventName;
      if (!map.has(evKey)) {
        map.set(evKey, {
          eventId: w.eventId,
          eventName: w.eventName,
          eventCategory: w.eventCategory,
          eventVenue: w.eventVenue,
          eventTime: w.eventTime,
          publishedAt: w.publishedAt,
          winnersList: [],
        });
      }
      map.get(evKey).winnersList.push(w);
    });
    return Array.from(map.values());
  }, [filteredWinners]);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas, #F0F4FC)', color: 'var(--text-primary, #0F172A)', paddingBottom: '60px' }}>
      {/* Top Navbar */}
      <nav
        style={{
          background: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(12px)',
          borderBottom: '1px solid #E2E8F0',
          padding: '16px 28px',
          position: 'sticky',
          top: 0,
          zIndex: 100,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 2px 8px rgba(27, 84, 181, 0.05)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <button
            type="button"
            onClick={() => navigate('/events')}
            style={{
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              color: 'var(--primary-blue, #1B54B5)',
              borderRadius: '8px',
              padding: '6px 14px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.85rem',
              fontWeight: 600,
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
            }}
          >
            <FiArrowLeft /> Back to Events
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--primary-blue, #1B54B5)' }}>
              {eventName}
            </span>
            <span
              style={{
                fontSize: '0.75rem',
                color: 'var(--primary-blue, #1B54B5)',
                padding: '3px 10px',
                borderRadius: '12px',
                background: 'rgba(84, 126, 235, 0.12)',
                border: '1px solid rgba(27, 84, 181, 0.2)',
                fontWeight: 700,
              }}
            >
              Official Winners Gallery
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={fetchData}
          style={{
            background: '#FFFFFF',
            border: '1px solid #CBD5E1',
            color: 'var(--text-secondary, #475569)',
            borderRadius: '8px',
            padding: '6px 12px',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          <FiRefreshCw className={loading ? 'spin-icon' : ''} />
          <span>Refresh</span>
        </button>
      </nav>

      {/* Main Container */}
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '32px 24px' }}>
        {/* Hero Section */}
        <section
          style={{
            background: 'linear-gradient(135deg, #1B54B5 0%, #547EEB 100%)',
            borderRadius: '20px',
            padding: '36px 32px',
            marginBottom: '32px',
            boxShadow: '0 12px 30px rgba(27, 84, 181, 0.25)',
            position: 'relative',
            overflow: 'hidden',
            color: '#FFFFFF',
          }}
        >
          <div style={{ maxWidth: '720px' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'rgba(255, 255, 255, 0.2)',
                border: '1px solid rgba(255, 255, 255, 0.3)',
                color: '#FFFFFF',
                borderRadius: '20px',
                padding: '4px 14px',
                fontSize: '0.8rem',
                fontWeight: 700,
                marginBottom: '12px',
              }}
            >
              <FiAward />
              <span>Official Results & Accolades</span>
            </div>
            <h1 style={{ fontSize: '2.4rem', fontWeight: 900, color: '#FFFFFF', margin: 0, letterSpacing: '-0.02em' }}>
              Hall of Champions
            </h1>
            <p style={{ color: 'rgba(255, 255, 255, 0.9)', fontSize: '1rem', marginTop: '10px', lineHeight: 1.6 }}>
              Congratulations to all participating colleges, teams, and students! Below are the official winning teams announced by the Central Organizing Committee.
            </p>
          </div>
        </section>

        {/* Filter Bar */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '14px',
            padding: '14px 20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '28px',
            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.04)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
              Filter by Competition:
            </span>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="competition-dropdown"
              style={{
                minWidth: '220px',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #CBD5E1',
                background: '#FFFFFF',
                color: '#0F172A',
                fontWeight: 600,
                fontSize: '0.88rem',
              }}
            >
              <option value="ALL">All Competitions ({winnersByEvent.length})</option>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary, #475569)', fontWeight: 600 }}>
            Total Winning Teams: <strong style={{ color: 'var(--primary-blue, #1B54B5)', fontSize: '1rem' }}>{filteredWinners.length}</strong>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div
            style={{
              textAlign: 'center',
              padding: '4rem',
              color: 'var(--text-secondary, #64748B)',
              background: '#FFFFFF',
              borderRadius: '18px',
              border: '1px solid #E2E8F0',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.03)',
            }}
          >
            <FiLoader className="spin-icon" size={32} style={{ color: 'var(--primary-blue, #1B54B5)', marginBottom: '1rem' }} />
            <h3 style={{ color: 'var(--text-primary, #0F172A)' }}>Loading published winner announcements...</h3>
          </div>
        ) : winnersByEvent.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '4rem',
              color: 'var(--text-secondary, #64748B)',
              background: '#FFFFFF',
              borderRadius: '18px',
              border: '1px solid #E2E8F0',
              boxShadow: '0 4px 12px rgba(0, 0, 0, 0.03)',
            }}
          >
            <FiAward size={48} style={{ color: 'var(--primary-blue, #1B54B5)', marginBottom: '1rem', opacity: 0.6 }} />
            <h2 style={{ color: 'var(--text-primary, #0F172A)', fontSize: '1.4rem', fontWeight: 800 }}>
              No Winners Announced Yet
            </h2>
            <p style={{ fontSize: '0.92rem', color: '#64748B', marginTop: '6px' }}>
              Official results for this competition are currently being compiled and will be published here soon.
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '36px' }}>
            {winnersByEvent.map((evGroup) => (
              <div
                key={evGroup.eventId || evGroup.eventName}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '20px',
                  padding: '24px',
                  boxShadow: '0 4px 16px rgba(27, 84, 181, 0.06)',
                }}
              >
                {/* Event Header */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    flexWrap: 'wrap',
                    gap: '12px',
                    marginBottom: '20px',
                    borderBottom: '1px solid #F1F5F9',
                    paddingBottom: '14px',
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        color: 'var(--primary-blue, #1B54B5)',
                        background: 'rgba(27, 84, 181, 0.08)',
                        padding: '3px 10px',
                        borderRadius: '6px',
                      }}
                    >
                      {evGroup.eventCategory || 'Technical'}
                    </span>
                    <h2 style={{ fontSize: '1.4rem', fontWeight: 900, color: 'var(--text-primary, #0F172A)', margin: '6px 0 2px 0' }}>
                      {evGroup.eventName}
                    </h2>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #64748B)', display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
                      {evGroup.eventVenue && <span>📍 {evGroup.eventVenue}</span>}
                      {evGroup.eventTime && <span>🕐 {evGroup.eventTime}</span>}
                    </div>
                  </div>

                  <span
                    style={{
                      background: 'rgba(16, 185, 129, 0.1)',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      color: '#059669',
                      padding: '4px 10px',
                      borderRadius: '10px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                    }}
                  >
                    <FiCheckCircle size={13} /> Official Result
                  </span>
                </div>

                {/* Winning LOTs Cards Grid */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: '16px',
                  }}
                >
                  {evGroup.winnersList
                    .sort((a, b) => a.rank - b.rank)
                    .map((win) => {
                      const isGold = win.rank === 1;
                      const isSilver = win.rank === 2;
                      const isBronze = win.rank === 3;

                      return (
                        <div
                          key={win.id || win.lotName}
                          style={{
                            background: isGold
                              ? 'linear-gradient(135deg, #FFFBEB 0%, #FEF3C7 100%)'
                              : isSilver
                              ? 'linear-gradient(135deg, #F8FAFC 0%, #F1F5F9 100%)'
                              : isBronze
                              ? 'linear-gradient(135deg, #FFF7ED 0%, #FFEDD5 100%)'
                              : '#FFFFFF',
                            border: isGold
                              ? '1.5px solid #FCD34D'
                              : isSilver
                              ? '1.5px solid #CBD5E1'
                              : isBronze
                              ? '1.5px solid #FDBA74'
                              : '1px solid #E2E8F0',
                            borderRadius: '16px',
                            padding: '18px',
                            boxShadow: isGold
                              ? '0 6px 16px rgba(245, 158, 11, 0.15)'
                              : '0 4px 12px rgba(0, 0, 0, 0.04)',
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '6px',
                                fontWeight: 800,
                                fontSize: '0.88rem',
                                color: isGold ? '#B45309' : isSilver ? '#334155' : isBronze ? '#C2410C' : '#1E293B',
                              }}
                            >
                              {isGold ? '🥇 ' : isSilver ? '🥈 ' : isBronze ? '🥉 ' : `#${win.rank} `}
                              {win.prizeTitle}
                            </span>
                            <span
                              style={{
                                background: 'rgba(27, 84, 181, 0.1)',
                                padding: '4px 10px',
                                borderRadius: '8px',
                                fontSize: '0.92rem',
                                fontWeight: 900,
                                color: 'var(--primary-blue, #1B54B5)',
                              }}
                            >
                              {win.mark} Marks
                            </span>
                          </div>

                          <h3 style={{ margin: '12px 0 4px 0', fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)' }}>
                            {win.lotName}
                          </h3>
                          <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary, #475569)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <FiBookOpen className="inline-icon" /> {win.collegeName || 'Inter-College Delegation'}
                          </div>

                          {/* Winning Team Members list */}
                          <div style={{ marginTop: '14px', borderTop: '1px solid rgba(0, 0, 0, 0.06)', paddingTop: '10px' }}>
                            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--text-muted, #64748B)', marginBottom: '6px' }}>
                              Team Members ({win.members?.length || win.totalMembers || 0}):
                            </div>
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {win.members?.map((m) => (
                                <span
                                  key={m.id}
                                  style={{
                                    background: '#FFFFFF',
                                    border: '1px solid #E2E8F0',
                                    color: 'var(--text-primary, #0F172A)',
                                    padding: '3px 8px',
                                    borderRadius: '6px',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                  }}
                                >
                                  {m.studentName} {m.rollNumber ? `(${m.rollNumber})` : ''}
                                </span>
                              ))}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PublicWinnersView;
