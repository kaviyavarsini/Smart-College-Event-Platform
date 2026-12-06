import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiCalendar,
  FiClock,
  FiMapPin,
  FiCheckCircle,
  FiSave,
  FiRefreshCw,
  FiArrowRight,
  FiExternalLink,
  FiInfo,
  FiAlertCircle,
  FiTag,
} from 'react-icons/fi';
import adminService from '../services/adminService';
import { useEventConfig } from '../context/EventConfigContext';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const AdminEventSettings = () => {
  const navigate = useNavigate();
  const { updateEventConfigState, refreshEventConfig } = useEventConfig();

  const [formData, setFormData] = useState({
    eventName: 'TECHNOVA 2K26',
    eventDate: '2026-11-15',
    eventTime: '09:30 AM – 04:30 PM (IST)',
    reportingTime: '08:30 AM',
    venue: 'Main Auditorium & Computer Science Block',
    location: 'Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi – 626 124',
    description: 'National Level Intercollegiate Technical Symposium',
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [popup, setPopup] = useState({ isOpen: false, title: '', message: '' });

  // Preview countdown state
  const [previewTimeLeft, setPreviewTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const data = await adminService.getIntercollegiateEvent();
      if (data) {
        setFormData({
          eventName: data.eventName || 'TECHNOVA 2K26',
          eventDate: data.eventDate || '2026-11-15',
          eventTime: data.eventTime || '09:30 AM – 04:30 PM (IST)',
          reportingTime: data.reportingTime || '08:30 AM',
          venue: data.venue || 'Main Auditorium & Computer Science Block',
          location: data.location || 'Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi – 626 124',
          description: data.description || 'National Level Intercollegiate Technical Symposium',
        });
      }
    } catch (err) {
      console.error('Error fetching intercollegiate event settings:', err);
      setAlertMsg({ type: 'error', text: 'Failed to load event settings. Default configuration loaded.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  // Update live preview countdown whenever eventDate or eventTime changes
  useEffect(() => {
    const updateCountdown = () => {
      if (!formData.eventDate) return;
      let target;
      try {
        const timePart = formData.eventTime?.match(/(\d{1,2}):(\d{2})/);
        const hours = timePart ? parseInt(timePart[1], 10) : 9;
        const mins = timePart ? parseInt(timePart[2], 10) : 30;
        target = new Date(`${formData.eventDate}T${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:00`);
      } catch (e) {
        target = new Date(formData.eventDate);
      }

      const now = new Date().getTime();
      const difference = target.getTime() - now;

      if (isNaN(difference) || difference <= 0) {
        setPreviewTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      setPreviewTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      });
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [formData.eventDate, formData.eventTime]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.eventName.trim()) {
      setAlertMsg({ type: 'error', text: 'Event Name is required.' });
      return;
    }
    if (!formData.eventDate.trim()) {
      setAlertMsg({ type: 'error', text: 'Event Date is required.' });
      return;
    }
    if (!formData.venue.trim()) {
      setAlertMsg({ type: 'error', text: 'Event Venue is required.' });
      return;
    }

    setSaving(true);
    setAlertMsg({ type: '', text: '' });

    try {
      const res = await adminService.updateIntercollegiateEvent(formData);
      updateEventConfigState(res || formData);
      refreshEventConfig();
      setAlertMsg({
        type: 'success',
        text: 'Intercollegiate Event configuration updated successfully! The registration success page now displays these details.',
      });
      setPopup({
        isOpen: true,
        title: 'Event Schedule Updated',
        message: `The intercollegiate symposium schedule has been updated to "${formData.eventName}" on ${formData.eventDate}. All registered colleges, delegates, and visitors on the registration-success page will now see this updated date, time, and venue.`,
      });
    } catch (err) {
      console.error('Error saving event settings:', err);
      setAlertMsg({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Failed to save event configuration.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: '1080px', margin: '0 auto', padding: '32px 20px' }}>
      {/* Top Header Card */}
      <div
        style={{
          background: 'linear-gradient(135deg, #1E3A8A 0%, #1D4ED8 100%)',
          borderRadius: '20px',
          padding: '30px 32px',
          color: '#ffffff',
          marginBottom: '28px',
          boxShadow: '0 12px 30px rgba(30, 58, 138, 0.22)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '16px',
        }}
      >
        <div>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              background: 'rgba(255, 255, 255, 0.2)',
              border: '1px solid rgba(255, 255, 255, 0.35)',
              borderRadius: '9999px',
              padding: '4px 12px',
              fontSize: '0.78rem',
              fontWeight: 800,
              letterSpacing: '0.5px',
              marginBottom: '10px',
            }}
          >
            <span>ADMINISTRATIVE CONFIGURATION</span>
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 900, margin: '0 0 8px 0', letterSpacing: '-0.02em' }}>
            Intercollegiate Event & Schedule Settings
          </h1>
          <p style={{ margin: 0, fontSize: '0.98rem', color: '#E0E7FF', maxWidth: '640px', lineHeight: 1.5 }}>
            Configure the official symposium name, date, timing, and venue. These details will be dynamically rendered on the <strong>Registration Success page</strong>, delegation passes, and countdown timer.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/registration-success')}
          style={{
            background: 'rgba(255, 255, 255, 0.15)',
            border: '1px solid rgba(255, 255, 255, 0.3)',
            color: '#ffffff',
            borderRadius: '12px',
            padding: '10px 18px',
            fontSize: '0.88rem',
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            backdropFilter: 'blur(8px)',
          }}
          title="Preview Registration Success Page"
        >
          <span>Preview Success Page</span>
          <FiExternalLink size={15} />
        </button>
      </div>

      {alertMsg.text && (
        <div style={{ marginBottom: '22px' }}>
          <Alert type={alertMsg.type} message={alertMsg.text} onClose={() => setAlertMsg({ type: '', text: '' })} />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '24px', alignItems: 'start' }}>
        {/* Form Column */}
        <div
          style={{
            background: 'var(--white)',
            border: '1px solid var(--border-light)',
            borderRadius: '18px',
            padding: '28px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '20px', paddingBottom: '14px', borderBottom: '1px solid var(--border-light)' }}>
            <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: '#E8EEFB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-blue)' }}>
              <FiCalendar size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                Event Schedule Form
              </h2>
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Updated values reflect immediately</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {/* Event Name */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Intercollegiate Fest / Event Name *
              </label>
              <input
                type="text"
                name="eventName"
                value={formData.eventName}
                onChange={handleChange}
                placeholder="e.g. TECHNOVA 2K26"
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-blue)',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Event Date & Reporting Row */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  Official Event Date *
                </label>
                <input
                  type="date"
                  name="eventDate"
                  value={formData.eventDate}
                  onChange={handleChange}
                  required
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-blue)',
                    fontSize: '0.92rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  Reporting Time
                </label>
                <input
                  type="text"
                  name="reportingTime"
                  value={formData.reportingTime}
                  onChange={handleChange}
                  placeholder="e.g. 08:30 AM"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '10px',
                    border: '1px solid var(--border-blue)',
                    fontSize: '0.92rem',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            </div>

            {/* Event Time */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Symposium Timing *
              </label>
              <input
                type="text"
                name="eventTime"
                value={formData.eventTime}
                onChange={handleChange}
                placeholder="e.g. 09:30 AM – 04:30 PM (IST)"
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-blue)',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Venue */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Primary Venue / Hall *
              </label>
              <input
                type="text"
                name="venue"
                value={formData.venue}
                onChange={handleChange}
                placeholder="e.g. Main Auditorium & Computer Science Block"
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-blue)',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Campus Location */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Institution & Campus Address
              </label>
              <input
                type="text"
                name="location"
                value={formData.location}
                onChange={handleChange}
                placeholder="e.g. Ayya Nadar Janaki Ammal College (Autonomous), Sivakasi – 626 124"
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-blue)',
                  fontSize: '0.92rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Description */}
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '6px' }}>
                Description / Symposium Tagline
              </label>
              <textarea
                name="description"
                rows="2"
                value={formData.description}
                onChange={handleChange}
                placeholder="Short description or tagline..."
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-blue)',
                  fontSize: '0.88rem',
                  outline: 'none',
                  boxSizing: 'border-box',
                  resize: 'vertical',
                }}
              />
            </div>

            {/* Save Button */}
            <div style={{ marginTop: '8px' }}>
              <button
                type="submit"
                disabled={saving || loading}
                style={{
                  background: 'linear-gradient(135deg, #10B981, #059669)',
                  border: 'none',
                  color: '#ffffff',
                  borderRadius: '12px',
                  padding: '13px 28px',
                  fontWeight: 800,
                  fontSize: '0.98rem',
                  cursor: saving || loading ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
                  transition: 'all 0.2s',
                  width: '100%',
                  justifyContent: 'center',
                }}
              >
                {saving ? (
                  <>
                    <FiRefreshCw className="spin" size={17} />
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <>
                    <FiSave size={18} />
                    <span>Save Intercollegiate Event Schedule</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Live Preview Column */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Card: What Students & Leaders See */}
          <div
            style={{
              background: 'var(--white)',
              border: '2px solid var(--border-blue)',
              borderRadius: '18px',
              padding: '24px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ fontSize: '0.78rem', color: 'var(--primary-blue)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                <FiTag />
                <span>Live Sync Preview on Registration-Success</span>
              </div>
              <span style={{ fontSize: '0.72rem', background: '#ECFDF5', color: '#047857', border: '1px solid #A7F3D0', padding: '2px 8px', borderRadius: '12px', fontWeight: 800 }}>
                ACTIVE SYNC
              </span>
            </div>

            <div style={{ background: 'var(--bg-canvas)', borderRadius: '14px', padding: '16px', marginBottom: '16px' }}>
              <div style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--text-primary)', marginBottom: '4px' }}>
                {formData.eventName || 'Event Name'}
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                {formData.description || 'Intercollegiate Symposium'}
              </div>
            </div>

            {/* Preview Countdown */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '6px', textTransform: 'uppercase' }}>
                ⏳ Live Countdown Timer
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '8px', padding: '6px 10px', minWidth: '45px' }}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--primary-blue)' }}>{previewTimeLeft.days}</div>
                  <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700 }}>DAYS</div>
                </div>
                <span style={{ fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '8px', padding: '6px 10px', minWidth: '45px' }}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--primary-blue)' }}>{String(previewTimeLeft.hours).padStart(2, '0')}</div>
                  <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700 }}>HOURS</div>
                </div>
                <span style={{ fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '8px', padding: '6px 10px', minWidth: '45px' }}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 900, color: 'var(--primary-blue)' }}>{String(previewTimeLeft.minutes).padStart(2, '0')}</div>
                  <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700 }}>MINS</div>
                </div>
                <span style={{ fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '8px', padding: '6px 10px', minWidth: '45px' }}>
                  <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#059669' }}>{String(previewTimeLeft.seconds).padStart(2, '0')}</div>
                  <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontWeight: 700 }}>SECS</div>
                </div>
              </div>
            </div>

            {/* Schedule Items */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.84rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
                <FiCalendar color="#1B54B5" size={16} />
                <span><strong>Date:</strong> {formData.eventDate || 'Not set'}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
                <FiClock color="#059669" size={16} />
                <span><strong>Time:</strong> {formData.eventTime} (Reporting: {formData.reportingTime})</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-primary)' }}>
                <FiMapPin color="#DC2626" size={16} />
                <span><strong>Venue:</strong> {formData.venue}</span>
              </div>
            </div>
          </div>

          {/* Quick Info Box */}
          <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '14px', padding: '16px 20px', color: '#92400E', fontSize: '0.85rem', lineHeight: 1.6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 800, marginBottom: '6px' }}>
              <FiInfo size={16} />
              <span>How This Works:</span>
            </div>
            When you update the date, time, or venue here, the changes are saved to the central database. The <strong>/registration-success</strong> page automatically pulls this updated schedule and dynamically updates its live countdown timer, reminder cards, and Google Calendar export.
          </div>
        </div>
      </div>

      <ActionPopup
        isOpen={popup.isOpen}
        type="success"
        title={popup.title}
        message={popup.message}
        onClose={() => setPopup({ isOpen: false, title: '', message: '' })}
      />
    </div>
  );
};

export default AdminEventSettings;
