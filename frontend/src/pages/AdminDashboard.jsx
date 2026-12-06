import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  FiCalendar,
  FiUsers,
  FiBookOpen,
  FiDollarSign,
  FiArrowRight,
  FiLoader,
  FiRefreshCw,
  FiCheckCircle,
  FiCoffee,
  FiClock,
  FiMapPin,
  FiEdit2,
} from 'react-icons/fi';
import adminService from '../services/adminService';
import authService from '../services/authService';
import '../styles/dashboard.css';

const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [eventSettings, setEventSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const admin = authService.getCurrentAdmin();

  const fetchDashboardStats = async () => {
    setLoading(true);
    setError('');
    try {
      const [statsData, eventData] = await Promise.all([
        adminService.getDashboardStats().catch((err) => {
          console.error('Stats error:', err);
          return null;
        }),
        adminService.getIntercollegiateEvent().catch((err) => {
          console.error('Event settings error:', err);
          return null;
        }),
      ]);
      if (statsData) setStats(statsData);
      if (eventData) setEventSettings(eventData);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('Your admin session has expired or requires authorization. Please log in as Admin.');
      } else {
        setError('Unable to load real-time statistics from backend server. Please check backend connection.');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
  }, []);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount || 0);
  };

  const vegCount = stats?.vegCount ?? 0;
  const nonVegCount = stats?.nonVegCount ?? 0;
  const totalMeals = vegCount + nonVegCount;
  const vegPercent = totalMeals > 0 ? Math.round((vegCount / totalMeals) * 100) : 0;
  const nonVegPercent = totalMeals > 0 ? 100 - vegPercent : 0;

  return (
    <div className="dashboard-view-container">
      {/* Hero Welcome Banner */}
      <section className="dash-hero-card">
        <div className="hero-glow-blob"></div>
        <div className="hero-text-content">
          <div className="hero-badge">
            <FiCheckCircle />
            <span>Live Database Metrics</span>
          </div>
          <h1 className="dash-hero-title">
            Welcome back, {admin?.name || 'Administrator'}!
          </h1>
          <p className="dash-hero-subtitle">
            Overview of event registrations, college participation, revenue, and catering distribution for the Smart College Event Platform.
          </p>
        </div>
        <button
          onClick={fetchDashboardStats}
          className="refresh-stats-btn"
          title="Refresh Statistics"
          disabled={loading}
        >
          <FiRefreshCw className={loading ? 'spin-icon' : ''} />
          <span>Refresh Data</span>
        </button>
      </section>

      {error && (
        <div className="dash-error-banner">
          <span>{error}</span>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <button onClick={fetchDashboardStats} className="retry-btn">
              Retry
            </button>
            <Link to="/login" className="retry-btn" style={{ textDecoration: 'none', background: 'var(--primary, #6366f1)', color: '#fff' }}>
              Log in as Admin
            </Link>
          </div>
        </div>
      )}

      {/* 4 KEY CORE METRIC CARDS */}
      <section className="stats-metric-grid">
        {/* 1. Total Events */}
        <div className="metric-card card-gradient-cyan">
          <div className="metric-card-header">
            <div className="metric-icon-box icon-cyan">
              <FiCalendar />
            </div>
            <Link to="/admin/events" className="metric-action-link" title="View all events">
              <FiArrowRight />
            </Link>
          </div>
          <div className="metric-card-body">
            <span className="metric-title">Total Events</span>
            <div className="metric-value" id="stat-total-events">
              {loading ? <FiLoader className="spin-icon" /> : stats?.totalEvents ?? 0}
            </div>
            <span className="metric-hint">Active competitions & workshops</span>
          </div>
        </div>

        {/* 2. Total Registered Students */}
        <div className="metric-card card-gradient-indigo">
          <div className="metric-card-header">
            <div className="metric-icon-box icon-indigo">
              <FiUsers />
            </div>
            <Link to="/admin/registrations" className="metric-action-link" title="View registrations">
              <FiArrowRight />
            </Link>
          </div>
          <div className="metric-card-body">
            <span className="metric-title">Total Registered Students</span>
            <div className="metric-value" id="stat-total-students">
              {loading ? <FiLoader className="spin-icon" /> : stats?.totalStudents ?? 0}
            </div>
            <span className="metric-hint">Individual student registrations</span>
          </div>
        </div>

        {/* 3. Total Colleges */}
        <div className="metric-card card-gradient-violet">
          <div className="metric-card-header">
            <div className="metric-icon-box icon-violet">
              <FiBookOpen />
            </div>
            <Link to="/admin/registrations" className="metric-action-link" title="View colleges">
              <FiArrowRight />
            </Link>
          </div>
          <div className="metric-card-body">
            <span className="metric-title">Total Colleges</span>
            <div className="metric-value" id="stat-total-colleges">
              {loading ? <FiLoader className="spin-icon" /> : stats?.totalColleges ?? 0}
            </div>
            <span className="metric-hint">Unique participating institutions</span>
          </div>
        </div>

        {/* 4. Total Revenue */}
        <div className="metric-card card-gradient-emerald">
          <div className="metric-card-header">
            <div className="metric-icon-box icon-emerald">
              <FiDollarSign />
            </div>
            <span className="metric-tag tag-emerald">Live Revenue</span>
          </div>
          <div className="metric-card-body">
            <span className="metric-title">Total Revenue</span>
            <div className="metric-value" id="stat-total-revenue">
              {loading ? <FiLoader className="spin-icon" /> : formatCurrency(stats?.totalRevenue ?? (stats?.totalStudents ?? 0) * 200)}
            </div>
            <span className="metric-hint">₹200 per individual delegate</span>
          </div>
        </div>
      </section>

      {/* INTERCOLLEGIATE EVENT SCHEDULE & VENUE CARD (MATCHING DASHBOARD UI) */}
      <section className="meal-distribution-container" style={{ marginBottom: '2rem' }}>
        <div className="meal-dist-header">
          <div className="meal-dist-title-box">
            <h2 className="meal-dist-heading">
              <span className="meal-dist-heading-icon">
                <FiCalendar />
              </span>
              <span>Intercollegiate Event Schedule & Venue</span>
            </h2>
            <p className="meal-dist-subtitle">
              Active parameters for <strong>{eventSettings?.eventName || 'TECHNOVA 2K26'}</strong> · Configured by Admin for student registration display
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <div className="meal-total-badge" style={{ background: '#ECFDF5', borderColor: '#A7F3D0', color: '#059669' }}>
              <FiCheckCircle size={14} color="#059669" />
              <span>Public Registration Display Active</span>
            </div>

            <Link
              to="/admin/event-settings"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'var(--gradient-primary, linear-gradient(135deg, #1B54B5 0%, #153E85 100%))',
                color: '#ffffff',
                padding: '0.45rem 0.95rem',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 700,
                textDecoration: 'none',
                boxShadow: '0 2px 6px rgba(27, 84, 181, 0.25)',
                transition: 'all 0.2s',
              }}
            >
              <FiEdit2 size={13} />
              <span>Update Date & Venue</span>
            </Link>

            <a
              href="/registration-success"
              target="_blank"
              rel="noopener noreferrer"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                background: 'var(--white)',
                color: 'var(--primary-blue)',
                border: '1px solid var(--border-blue)',
                padding: '0.45rem 0.95rem',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <span>View Registration Page</span>
              <FiArrowRight size={13} />
            </a>
          </div>
        </div>

        {/* 3 Balanced Metric Cards Matching Present Dashboard UI */}
        <div className="meal-cards-grid">
          {/* Card 1: Event Date */}
          <div
            className="meal-card-item"
            style={{
              background: 'linear-gradient(135deg, #F0F9FF 0%, #E0F2FE 100%)',
              border: '1.5px solid #BAE6FD',
              boxShadow: '0 2px 8px rgba(2, 132, 199, 0.08)',
            }}
          >
            <div className="meal-card-info">
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: '#0369A1',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  letterSpacing: '0.04em',
                }}
              >
                <FiCalendar size={13} />
                <span>Event Date</span>
              </span>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0C4A6E', margin: '4px 0 2px 0' }}>
                {eventSettings?.eventDate || '2026-11-15'}
              </h3>
              <p style={{ fontSize: '0.76rem', color: '#0284C7', margin: 0 }}>
                Live countdown active on student page
              </p>
            </div>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              background: '#BAE6FD',
              color: '#0284C7',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <FiCalendar size={22} />
            </div>
          </div>

          {/* Card 2: Event Timing */}
          <div
            className="meal-card-item"
            style={{
              background: 'linear-gradient(135deg, #F0FDF4 0%, #DCFCE7 100%)',
              border: '1.5px solid #86EFAC',
              boxShadow: '0 2px 8px rgba(16, 185, 129, 0.08)',
            }}
          >
            <div className="meal-card-info">
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: '#047857',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  letterSpacing: '0.04em',
                }}
              >
                <FiClock size={13} />
                <span>Event Timing & Reporting</span>
              </span>
              <h3 style={{ fontSize: '1.18rem', fontWeight: 800, color: '#065F46', margin: '4px 0 2px 0' }}>
                {eventSettings?.eventTime || '09:30 AM – 04:30 PM'}
              </h3>
              <p style={{ fontSize: '0.76rem', color: '#059669', margin: 0 }}>
                Reporting: {eventSettings?.reportingTime || '08:30 AM'}
              </p>
            </div>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              background: '#BBF7D0',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <FiClock size={22} />
            </div>
          </div>

          {/* Card 3: Venue & Place */}
          <div
            className="meal-card-item"
            style={{
              background: 'linear-gradient(135deg, #F5F3FF 0%, #EDE9FE 100%)',
              border: '1.5px solid #DDD6FE',
              boxShadow: '0 2px 8px rgba(124, 58, 237, 0.08)',
            }}
          >
            <div className="meal-card-info" style={{ minWidth: 0 }}>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: '#6D28D9',
                  textTransform: 'uppercase',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  letterSpacing: '0.04em',
                }}
              >
                <FiMapPin size={13} />
                <span>Official Venue & Location</span>
              </span>
              <h3 style={{ fontSize: '1.08rem', fontWeight: 800, color: '#4C1D95', margin: '4px 0 2px 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={eventSettings?.venue || 'Main Auditorium'}>
                {eventSettings?.venue || 'Main Auditorium'}
              </h3>
              <p style={{ fontSize: '0.76rem', color: '#6D28D9', margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={eventSettings?.location || 'Ayya Nadar Janaki Ammal College, Sivakasi'}>
                {eventSettings?.location || 'Ayya Nadar Janaki Ammal College, Sivakasi'}
              </p>
            </div>
            <div style={{
              width: '44px',
              height: '44px',
              borderRadius: '10px',
              background: '#DDD6FE',
              color: '#7C3AED',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <FiMapPin size={22} />
            </div>
          </div>
        </div>

        {/* Footer info & quick configuration link */}
        <div className="meal-dist-footer">
          <span>Parameters saved here immediately update the student registration success page, countdown, and calendar links.</span>
          <Link to="/admin/event-settings" className="meal-breakdown-link">
            <span>Configure All Event Settings</span>
            <FiArrowRight />
          </Link>
        </div>
      </section>

      {/* DEDICATED MEAL & CATERING DISTRIBUTION ANALYTICS */}
      <section className="meal-distribution-container">
        <div className="meal-dist-header">
          <div className="meal-dist-title-box">
            <h2 className="meal-dist-heading">
              <span className="meal-dist-heading-icon">
                <FiCoffee />
              </span>
              Catering & Meal Distribution
            </h2>
            <p className="meal-dist-subtitle">
              Real-time headcount of student dietary selections for event lunch catering management
            </p>
          </div>
          <div className="meal-total-badge">
            <span>Total Food Packs:</span>
            <strong>{loading ? '...' : totalMeals}</strong>
          </div>
        </div>

        {/* Proportional Ratio Progress Bar */}
        <div className="meal-ratio-bar-wrapper">
          <div className="meal-ratio-labels">
            <span className="ratio-label-veg">
              <span>🌱 Vegetarian:</span>
              <strong>{loading ? '...' : `${vegCount} (${vegPercent}%)`}</strong>
            </span>
            <span className="ratio-label-nonveg">
              <span>🍗 Non-Veg:</span>
              <strong>{loading ? '...' : `${nonVegCount} (${nonVegPercent}%)`}</strong>
            </span>
          </div>
          <div className="meal-ratio-bar" title={`Veg: ${vegPercent}% | Non-Veg: ${nonVegPercent}%`}>
            <div
              className="ratio-fill-veg"
              style={{ width: `${totalMeals > 0 ? vegPercent : 50}%` }}
            ></div>
            <div
              className="ratio-fill-nonveg"
              style={{ width: `${totalMeals > 0 ? nonVegPercent : 50}%` }}
            ></div>
          </div>
        </div>

        {/* Veg and Non-Veg Specialized Cards */}
        <div className="meal-cards-grid">
          {/* Vegetarian Meal Card */}
          <div className="meal-card-item meal-card-veg">
            <div className="meal-card-info">
              <span className="meal-card-tag meal-card-tag-veg">
                <span>🌱</span> Pure Vegetarian
              </span>
              <h3 className="meal-card-title">Veg Lunch Meals</h3>
              <p className="meal-card-desc">Standard vegetarian meals with refreshments</p>
            </div>
            <div className="meal-card-stat">
              <span className="meal-count-num meal-count-veg" id="stat-veg-count">
                {loading ? <FiLoader className="spin-icon" /> : vegCount}
              </span>
              <span className="meal-percent-pill pill-veg">
                {totalMeals > 0 ? `${vegPercent}% of total` : '0%'}
              </span>
            </div>
          </div>

          {/* Non-Vegetarian Meal Card */}
          <div className="meal-card-item meal-card-nonveg">
            <div className="meal-card-info">
              <span className="meal-card-tag meal-card-tag-nonveg">
                <span>🍗</span> Non-Vegetarian
              </span>
              <h3 className="meal-card-title">Non-Veg Lunch Meals</h3>
              <p className="meal-card-desc">Non-vegetarian meal boxes with sides</p>
            </div>
            <div className="meal-card-stat">
              <span className="meal-count-num meal-count-nonveg" id="stat-non-veg-count">
                {loading ? <FiLoader className="spin-icon" /> : nonVegCount}
              </span>
              <span className="meal-percent-pill pill-nonveg">
                {totalMeals > 0 ? `${nonVegPercent}% of total` : '0%'}
              </span>
            </div>
          </div>
        </div>

        {/* Footer info & link to roster */}
        <div className="meal-dist-footer">
          <span>Meal selections are submitted by students during event enrollment.</span>
          <Link to="/admin/registrations" className="meal-breakdown-link">
            <span>View Participant Registration Roster</span>
            <FiArrowRight />
          </Link>
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;
