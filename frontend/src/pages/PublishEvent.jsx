import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  FiPlusCircle,
  FiClock,
  FiMapPin,
  FiUsers,
  FiFileText,
  FiUser,
  FiLoader,
  FiArrowLeft,
  FiCheckCircle,
  FiAlertCircle,
  FiCalendar,
  FiTag,
} from 'react-icons/fi';
import organizerService from '../services/organizerService';
import authService from '../services/authService';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const PublishEvent = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const currentUser = authService.getCurrentUser();

  // ── Assigned events (loaded on mount) ───────────────────────────────────────
  const [assignedEvents, setAssignedEvents] = useState([]);
  const [loadingAssigned, setLoadingAssigned] = useState(true);
  const [selectedEventId, setSelectedEventId] = useState('');

  // ── Form state ───────────────────────────────────────────────────────────────
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    time: '11:00 AM',  // kept in sync with the default picker values below
    venue: '',
    maxParticipants: '',
    description: '',
    rules: '',
    organizingStaffName: currentUser?.name || '',
  });

  // ── 12-hour time picker state ─────────────────────────────────────────────────
  const [timeHour, setTimeHour]     = useState('11');
  const [timeMinute, setTimeMinute] = useState('00');
  const [timePeriod, setTimePeriod] = useState('AM');

  // Parse a stored time string (e.g. "11:30 AM") into the three picker parts.
  const parseTimeString = (timeStr) => {
    if (!timeStr || !timeStr.trim()) return;
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (match) {
      setTimeHour(String(parseInt(match[1], 10)));   // "9", "11", "1" …
      setTimeMinute(match[2]);                        // "00", "15", "30", "45"
      setTimePeriod(match[3].toUpperCase());          // "AM" or "PM"
    }
  };

  // Build the canonical time string whenever any picker part changes.
  const buildTimeString = (h, m, p) => `${h}:${m} ${p}`;

  const handleTimeHourChange = (e) => {
    const h = e.target.value;
    setTimeHour(h);
    setFormData((prev) => ({ ...prev, time: buildTimeString(h, timeMinute, timePeriod) }));
    if (formErrors.time) setFormErrors((prev) => ({ ...prev, time: '' }));
  };

  const handleTimeMinuteChange = (e) => {
    const m = e.target.value;
    setTimeMinute(m);
    setFormData((prev) => ({ ...prev, time: buildTimeString(timeHour, m, timePeriod) }));
    if (formErrors.time) setFormErrors((prev) => ({ ...prev, time: '' }));
  };

  const handleTimePeriodChange = (e) => {
    const p = e.target.value;
    setTimePeriod(p);
    setFormData((prev) => ({ ...prev, time: buildTimeString(timeHour, timeMinute, p) }));
    if (formErrors.time) setFormErrors((prev) => ({ ...prev, time: '' }));
  };

  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success',
    title: '',
    message: '',
  });

  // ── Load assigned events on mount ────────────────────────────────────────────
  useEffect(() => {
    const fetchAssigned = async () => {
      setLoadingAssigned(true);
      try {
        const data = await organizerService.getAssignedEvents();
        const list = data || [];
        setAssignedEvents(list);

        const targetId = location.state?.eventId;
        if (targetId) {
          const picked = list.find((ev) => String(ev.id) === String(targetId));
          if (picked) {
            setSelectedEventId(String(picked.id));
            const existingTime = picked.time && picked.time !== 'TBA' ? picked.time : '';
            setFormData({
              name: picked.name || '',
              venue: picked.venue && picked.venue !== 'TBA' ? picked.venue : '',
              time: existingTime,
              category: picked.category || '',
              maxParticipants: picked.maxParticipants ? String(picked.maxParticipants) : '',
              description: picked.description || '',
              rules: picked.rules || '',
              organizingStaffName: picked.organizingStaffName || currentUser?.name || '',
            });
            parseTimeString(existingTime);
          }
        }
      } catch (err) {
        console.error('Failed to load assigned events', err);
        setAlertMsg({
          type: 'error',
          text: 'Could not load your assigned events. Please refresh.',
        });
      } finally {
        setLoadingAssigned(false);
      }
    };
    fetchAssigned();
  }, [location.state?.eventId]);

  // ── When organizer picks an event, pre-fill name / venue / existing details ──
  const handleEventSelect = (e) => {
    const id = e.target.value;
    setSelectedEventId(id);

    if (!id) {
      setFormData({
        name: '',
        category: '',
        time: '',
        venue: '',
        maxParticipants: '',
        description: '',
        rules: '',
        organizingStaffName: currentUser?.name || '',
      });
      setTimeHour('11');
      setTimeMinute('00');
      setTimePeriod('AM');
      return;
    }

    const picked = assignedEvents.find((ev) => String(ev.id) === String(id));
    if (picked) {
      const existingTime = picked.time && picked.time !== 'TBA' ? picked.time : '';
      setFormData({
        name: picked.name || '',
        venue: picked.venue && picked.venue !== 'TBA' ? picked.venue : '',
        time: existingTime,
        category: picked.category || '',
        maxParticipants: picked.maxParticipants ? String(picked.maxParticipants) : '',
        description: picked.description || '',
        rules: picked.rules || '',
        organizingStaffName: picked.organizingStaffName || currentUser?.name || '',
      });
      parseTimeString(existingTime);
    }
    // Clear event selection error if present
    if (formErrors.selectedEventId) {
      setFormErrors((prev) => ({ ...prev, selectedEventId: '' }));
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!selectedEventId) {
      errors.selectedEventId = 'Please select an assigned event to publish';
    }
    if (!formData.name || !formData.name.trim()) {
      errors.name = 'Event Name is required';
    }
    if (!formData.time || !formData.time.trim()) {
      errors.time = 'Event Time is required';
    }
    if (!formData.venue || !formData.venue.trim()) {
      errors.venue = 'Venue is required';
    }
    if (
      formData.maxParticipants === '' ||
      formData.maxParticipants === null ||
      isNaN(formData.maxParticipants) ||
      Number(formData.maxParticipants) <= 0
    ) {
      errors.maxParticipants = 'Max Participants per College must be a valid positive number (e.g. 2)';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    setAlertMsg({ type: '', text: '' });

    try {
      const payload = {
        name: formData.name.trim(),
        category: formData.category || 'Technical',
        time: formData.time.trim(),
        venue: formData.venue.trim(),
        maxParticipants: parseInt(formData.maxParticipants, 10),
        description: formData.description.trim(),
        rules: formData.rules.trim(),
        organizingStaffName: formData.organizingStaffName.trim() || currentUser?.name || '',
      };

      // Call the assignment-enforced publish endpoint
      const response = await organizerService.publishAssignedEvent(selectedEventId, payload);

      const successMsg = response.message || `Event "${payload.name}" was published successfully!`;
      setAlertMsg({
        type: 'success',
        text: successMsg,
      });
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Event Published Successfully',
        message: `Event "${payload.name}" has been published and is now open for participants!`,
      });

      // Navigate to dashboard after short delay
      setTimeout(() => {
        navigate('/organizer/dashboard');
      }, 1600);
    } catch (err) {
      console.error('Publish event failed:', err);

      const errorMsg = err.response?.status === 403
        ? (err.response?.data?.message || 'You are not authorized to publish this event. Only the assigned organizer can publish it.')
        : (err.response?.data?.message || 'Failed to publish event. Please check your inputs and try again.');

      setAlertMsg({
        type: 'error',
        text: errorMsg,
      });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Publication Failed',
        message: errorMsg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render: no assigned events state ────────────────────────────────────────
  if (!loadingAssigned && assignedEvents.length === 0) {
    return (
      <div className="admin-page-container">
        <div className="page-header-row-between">
          <div>
            <div
              className="page-header-badge"
              style={{
                background: 'rgba(16, 185, 129, 0.15)',
                borderColor: 'rgba(16, 185, 129, 0.3)',
                color: '#34d399',
              }}
            >
              <FiPlusCircle />
              <span>Event Publishing Portal</span>
            </div>
            <h1 className="page-main-title">Publish Event</h1>
          </div>
          <button
            type="button"
            onClick={() => navigate('/organizer/dashboard')}
            className="admin-secondary-btn btn-sm-auto"
          >
            <FiArrowLeft />
            <span>Back to Dashboard</span>
          </button>
        </div>

        <div
          className="empty-events-state"
          style={{ marginTop: '48px' }}
        >
          <FiAlertCircle className="empty-icon" style={{ color: '#f59e0b' }} />
          <h3>No Assigned Events</h3>
          <p style={{ maxWidth: '480px', textAlign: 'center' }}>
            You have not been assigned to any events yet. An Admin must assign you to an event
            before you can publish it. Please contact your administrator.
          </p>
          <button
            onClick={() => navigate('/organizer/dashboard')}
            className="admin-secondary-btn btn-sm-auto"
            style={{ marginTop: '20px' }}
          >
            <FiArrowLeft />
            <span>Back to Dashboard</span>
          </button>
        </div>
      </div>
    );
  }

  // ── Render: main form ────────────────────────────────────────────────────────
  return (
    <div className="admin-page-container">
      {/* Header */}
      <div className="page-header-row-between">
        <div>
          <div
            className="page-header-badge"
            style={{
              background: 'rgba(16, 185, 129, 0.15)',
              borderColor: 'rgba(16, 185, 129, 0.3)',
              color: '#34d399',
            }}
          >
            <FiPlusCircle />
            <span>Event Publishing Portal</span>
          </div>
          <h1 className="page-main-title">Publish Assigned Event</h1>
          <p className="page-main-subtitle">
            Select one of your assigned events and fill in the competition details.
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('/organizer/dashboard')}
          className="admin-secondary-btn btn-sm-auto"
        >
          <FiArrowLeft />
          <span>Back to Dashboard</span>
        </button>
      </div>

      {alertMsg.text && (
        <Alert
          type={alertMsg.type}
          message={alertMsg.text}
          onClose={() => setAlertMsg({ type: '', text: '' })}
        />
      )}

      {/* Form Card */}
      <div className="form-card-container" style={{ maxWidth: '850px', margin: '0 auto' }}>
        <div className="card-top-header">
          <h2 className="card-inner-title">
            <FiFileText className="card-title-icon" style={{ color: '#10b981' }} />
            <span>Event Publication Form</span>
          </h2>
          <span className="card-subtitle-hint">
            You can only publish events assigned to you by the Admin
          </span>
        </div>

        {loadingAssigned ? (
          <div className="page-loading-state">
            <FiLoader className="spin-icon" />
            <span>Loading your assigned events...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="admin-custom-form" noValidate>

            {/* 0. Select Assigned Event */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="publish-select-event">
                0. Select Assigned Event *
              </label>
              <div className="field-input-box">
                <FiCalendar className="field-icon" />
                <select
                  id="publish-select-event"
                  name="selectedEventId"
                  className={`field-input field-select ${formErrors.selectedEventId ? 'input-invalid' : ''}`}
                  value={selectedEventId}
                  onChange={handleEventSelect}
                  disabled={submitting}
                >
                  <option value="">— Choose an event you are assigned to —</option>
                  {assignedEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name}
                    </option>
                  ))}
                </select>
              </div>
              {formErrors.selectedEventId && (
                <span className="field-error-msg">{formErrors.selectedEventId}</span>
              )}
              {selectedEventId && (
                <span
                  style={{
                    fontSize: '0.78rem',
                    color: '#34d399',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    marginTop: '4px',
                  }}
                >
                  <FiCheckCircle />
                  You are authorized to publish this event
                </span>
              )}
            </div>

            {/* 1. Event Name (Fixed by Admin) */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="publish-event-name">
                1. Event Name * <span className="unique-badge" style={{ background: '#E2E8F0', color: '#475569', fontSize: '0.75rem', fontWeight: 700 }}>Declared by Admin</span>
              </label>
              <div className="field-input-box">
                <input
                  id="publish-event-name"
                  type="text"
                  name="name"
                  className={`field-input ${formErrors.name ? 'input-invalid' : ''}`}
                  placeholder="Event name assigned by Admin"
                  value={formData.name}
                  readOnly={true}
                  disabled={true}
                  style={{ cursor: 'not-allowed', backgroundColor: '#F1F5F9', border: '1.5px solid #CBD5E1', color: '#0F172A', fontWeight: 600 }}
                />
              </div>
              {formErrors.name && <span className="field-error-msg">{formErrors.name}</span>}
            </div>

            {/* Event Type (Fixed by Admin) */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="publish-event-category">
                Event Type * <span className="unique-badge" style={{ background: '#E2E8F0', color: '#475569', fontSize: '0.75rem', fontWeight: 700 }}>Declared by Admin</span>
              </label>
              <div className="field-input-box">
                <FiTag className="field-icon" />
                <input
                  id="publish-event-category"
                  type="text"
                  name="category"
                  className="field-input"
                  placeholder="Event type assigned by Admin"
                  value={formData.category || ''}
                  readOnly={true}
                  disabled={true}
                  style={{ cursor: 'not-allowed', backgroundColor: '#F1F5F9', border: '1.5px solid #CBD5E1', color: '#0F172A', fontWeight: 600 }}
                />
              </div>
            </div>

            {/* 2. Event Time & 3. Venue (Row) */}
            <div className="form-row-2col">
              {/* 2. Event Time – 12-hour picker */}
              <div className="form-field-group">
                <label className="field-label">
                  2. Event Time *
                </label>
                <div
                  className={`field-input-box ${formErrors.time ? 'input-invalid' : ''}`}
                  style={{ gap: '6px', flexWrap: 'nowrap', alignItems: 'center' }}
                >
                  <FiClock className="field-icon" style={{ flexShrink: 0 }} />

                  {/* Hour */}
                  <select
                    id="publish-event-time-hour"
                    className="field-input field-select"
                    style={{ flex: '1', minWidth: 0 }}
                    value={timeHour}
                    onChange={handleTimeHourChange}
                    disabled={submitting}
                    aria-label="Hour"
                  >
                    {[1,2,3,4,5,6,7,8,9,10,11,12].map((h) => (
                      <option key={h} value={String(h)}>{String(h).padStart(2,'0')}</option>
                    ))}
                  </select>

                  <span style={{ color: '#94a3b8', fontWeight: 700, flexShrink: 0 }}>:</span>

                  {/* Minute */}
                  <select
                    id="publish-event-time-minute"
                    className="field-input field-select"
                    style={{ flex: '1', minWidth: 0 }}
                    value={timeMinute}
                    onChange={handleTimeMinuteChange}
                    disabled={submitting}
                    aria-label="Minute"
                  >
                    {['00','15','30','45'].map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>

                  {/* AM / PM */}
                  <select
                    id="publish-event-time-period"
                    className="field-input field-select"
                    style={{
                      flex: '0 0 auto',
                      width: '72px',
                      color: '#0F172A',
                      backgroundColor: '#F8FAFD',
                      border: '1.5px solid #CBD5E1',
                      fontWeight: 600,
                      padding: '0 6px',
                      textAlign: 'center',
                    }}
                    value={timePeriod}
                    onChange={handleTimePeriodChange}
                    disabled={submitting}
                    aria-label="AM or PM"
                  >
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
                {formErrors.time && <span className="field-error-msg">{formErrors.time}</span>}
                <span style={{ fontSize: '0.76rem', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                  Selected: {formData.time || '—'}
                </span>
              </div>

              {/* 3. Venue */}
              <div className="form-field-group">
                <label className="field-label" htmlFor="publish-event-venue">
                  3. Venue *
                </label>
                <div className="field-input-box">
                  <FiMapPin className="field-icon" />
                  <input
                    id="publish-event-venue"
                    type="text"
                    name="venue"
                    className={`field-input ${formErrors.venue ? 'input-invalid' : ''}`}
                    placeholder="Enter venue"
                    value={formData.venue}
                    onChange={handleInputChange}
                    disabled={submitting}
                  />
                </div>
                {formErrors.venue && <span className="field-error-msg">{formErrors.venue}</span>}
              </div>
            </div>

            {/* 4. Max Participants per College */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="publish-event-max-participants">
                4. Max Participants per College *
              </label>
              <div className="field-input-box">
                <FiUsers className="field-icon" />
                <input
                  id="publish-event-max-participants"
                  type="number"
                  name="maxParticipants"
                  min="1"
                  step="1"
                  className={`field-input ${formErrors.maxParticipants ? 'input-invalid' : ''}`}
                  placeholder="e.g. 2 (students allowed per college)"
                  value={formData.maxParticipants}
                  onChange={handleInputChange}
                  disabled={submitting}
                />
              </div>
              <span style={{ fontSize: '0.76rem', color: '#94a3b8', display: 'block', marginTop: '4px' }}>
                Specifies how many students each college can register for this event (e.g. 2 for Debugging).
              </span>
              {formErrors.maxParticipants && (
                <span className="field-error-msg">{formErrors.maxParticipants}</span>
              )}
            </div>

            {/* 5. Description */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="publish-event-description">
                5. Description
              </label>
              <textarea
                id="publish-event-description"
                name="description"
                rows="3"
                className="field-textarea"
                placeholder="Enter description"
                value={formData.description}
                onChange={handleInputChange}
                disabled={submitting}
              />
            </div>

            {/* 6. Rules */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="publish-event-rules">
                6. Rules
              </label>
              <textarea
                id="publish-event-rules"
                name="rules"
                rows="3"
                className="field-textarea"
                placeholder="Enter rules"
                value={formData.rules}
                onChange={handleInputChange}
                disabled={submitting}
              />
            </div>

            {/* 7. Organizing Staff Name (Assigned Coordinator) */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="publish-event-staff-name">
                7. Organizing Staff Name <span className="unique-badge" style={{ background: '#E2E8F0', color: '#475569', fontSize: '0.75rem', fontWeight: 700 }}>Declared by Admin</span>
              </label>
              <div className="field-input-box">
                <FiUser className="field-icon" />
                <input
                  id="publish-event-staff-name"
                  type="text"
                  name="organizingStaffName"
                  className="field-input"
                  placeholder="Assigned coordinator name"
                  value={formData.organizingStaffName || ''}
                  readOnly={true}
                  disabled={true}
                  style={{ cursor: 'not-allowed', backgroundColor: '#F1F5F9', border: '1.5px solid #CBD5E1', color: '#0F172A', fontWeight: 600 }}
                />
              </div>
            </div>

            {/* Form Actions */}
            <div className="modal-actions-row" style={{ marginTop: '24px' }}>
              <button
                type="button"
                onClick={() => navigate('/organizer/dashboard')}
                className="admin-secondary-btn"
                disabled={submitting}
              >
                Cancel / Back
              </button>

              <button
                type="submit"
                className="admin-primary-btn"
                id="publish-event-submit-btn"
                disabled={submitting || !selectedEventId}
                style={{
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  borderColor: '#10b981',
                  boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
                }}
              >
                {submitting ? (
                  <>
                    <FiLoader className="spin-icon" />
                    <span>Publishing Event...</span>
                  </>
                ) : (
                  <>
                    <FiPlusCircle />
                    <span>Publish Event</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      <ActionPopup
        isOpen={popup.isOpen}
        type={popup.type}
        title={popup.title}
        message={popup.message}
        onClose={() => setPopup((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

export default PublishEvent;
