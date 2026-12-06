import React, { useState, useEffect } from 'react';
import {
  FiPlusCircle,
  FiCalendar,
  FiLoader,
  FiCheckCircle,
  FiSearch,
  FiTag,
  FiTrash2,
} from 'react-icons/fi';
import adminService from '../services/adminService';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const AddEvents = () => {
  const [eventName, setEventName] = useState('');
  const [eventType, setEventType] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ name: '', eventType: '' });
  const [eventList, setEventList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [fetching, setFetching] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success',
    title: '',
    message: '',
  });

  const fetchEvents = async () => {
    setFetching(true);
    try {
      const data = await adminService.getAllEvents();
      setEventList(data || []);
    } catch (err) {
      console.error('Failed to load events:', err);
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleNameChange = (e) => {
    setEventName(e.target.value);
    if (fieldErrors.name) {
      setFieldErrors((prev) => ({ ...prev, name: '' }));
    }
    if (error) setError('');
    if (success) setSuccess('');
  };

  const handleTypeChange = (e) => {
    setEventType(e.target.value);
    if (fieldErrors.eventType) {
      setFieldErrors((prev) => ({ ...prev, eventType: '' }));
    }
    if (error) setError('');
    if (success) setSuccess('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const trimmed = eventName.trim();
    const errors = {};

    if (!trimmed) {
      errors.name = 'Event Name is required and cannot be blank.';
    }

    if (!eventType) {
      errors.eventType = 'Event Type is required. Please select Technical or Non Technical.';
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      let validationMsg = 'Please provide both Event Name and Event Type.';
      if (errors.eventType && !errors.name) {
        validationMsg = 'Please select an Event Type.';
      } else if (errors.name && !errors.eventType) {
        validationMsg = 'Event Name is required.';
      }
      setError(validationMsg);
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Validation Error',
        message: validationMsg,
      });
      return;
    }

    setLoading(true);
    try {
      const created = await adminService.createEvent({
        name: trimmed,
        category: eventType,
      });
      const successMsg = `Event "${created.name}" (${created.category || eventType}) created successfully.`;
      setSuccess(successMsg);
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Event Created Successfully',
        message: successMsg,
      });
      setEventName('');
      setEventType('');
      setFieldErrors({ name: '', eventType: '' });
      fetchEvents();
    } catch (err) {
      console.error('Failed to create event:', err);
      const errorMsg = err.response?.data?.message || 'Failed to create event. Please check your input.';
      setError(errorMsg);
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Event Creation Failed',
        message: errorMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteEvent = async (id, name) => {
    if (
      !window.confirm(
        `Are you sure you want to delete event "${name}"?\n\nThis will permanently remove the event from the database.`
      )
    ) {
      return;
    }

    setDeletingId(id);
    setError('');
    setSuccess('');

    try {
      const response = await adminService.deleteEvent(id);
      const successMsg = response?.message || `Event "${name}" was deleted successfully.`;
      setSuccess(successMsg);
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Event Deleted',
        message: successMsg,
      });
      await fetchEvents();
    } catch (err) {
      console.error('Failed to delete event:', err);
      const errorMsg = err.response?.data?.message || 'Failed to delete event. Please try again.';
      setError(errorMsg);
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Delete Failed',
        message: errorMsg,
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredEvents = eventList.filter((ev) =>
    ev.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      <div className="page-header-block">
        <div className="page-header-badge">
          <FiPlusCircle />
          <span>Event Management</span>
        </div>
        <h1 className="page-main-title">Add Events</h1>
        <p className="page-main-subtitle">
          Create new event titles for intercollegiate competitions. Assigned organizers will complete the detailed specifications.
        </p>
      </div>

      <div className="add-staff-grid-layout">
        {/* Left Column: Add Event Form */}
        <div className="form-card-container">
          <div className="card-top-header">
            <h2 className="card-inner-title">
              <FiPlusCircle className="card-title-icon" />
              <span>Event Creation Form</span>
            </h2>
            <span className="card-subtitle-hint">Enter Event Name and select Event Type</span>
          </div>

          {success && <Alert type="success" message={success} />}
          {error && <Alert type="error" message={error} />}

          <form onSubmit={handleSubmit} className="admin-custom-form" noValidate>
            {/* Event Name Field */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="event-name-input">
                Event Name *
              </label>
              <div className="field-input-box">
                <FiCalendar className="field-icon" />
                <input
                  type="text"
                  id="event-name-input"
                  name="name"
                  className={`field-input ${fieldErrors.name ? 'input-invalid' : ''}`}
                  placeholder="e.g. Web Development Contest"
                  value={eventName}
                  onChange={handleNameChange}
                  disabled={loading}
                />
              </div>
              {fieldErrors.name && <span className="field-error-msg">{fieldErrors.name}</span>}
            </div>

            {/* Event Type Dropdown Field */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="event-type-select">
                Event Type *
              </label>
              <div className="field-input-box">
                <FiTag className="field-icon" />
                <select
                  id="event-type-select"
                  name="eventType"
                  className={`field-input field-select ${fieldErrors.eventType ? 'input-invalid' : ''}`}
                  value={eventType}
                  onChange={handleTypeChange}
                  disabled={loading}
                >
                  <option value="">-- Select Event Type --</option>
                  <option value="Technical">Technical</option>
                  <option value="Non Technical">Non Technical</option>
                </select>
              </div>
              {fieldErrors.eventType && (
                <span className="field-error-msg">{fieldErrors.eventType}</span>
              )}
            </div>

            <button
              type="submit"
              className="admin-primary-btn"
              id="add-event-submit-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <FiLoader className="spin-icon" />
                  <span>Saving Event...</span>
                </>
              ) : (
                <>
                  <FiPlusCircle />
                  <span>Create Event</span>
                </>
              )}
            </button>
          </form>
        </div>

        {/* Right Column: Existing Events Directory Table */}
        <div className="directory-card-container">
          <div className="directory-header-row">
            <div className="directory-title-wrap">
              <FiCalendar className="card-title-icon" />
              <h3>Created Events Directory ({eventList.length})</h3>
            </div>
            <div className="directory-search-box">
              <FiSearch className="search-box-icon" />
              <input
                type="text"
                placeholder="Search event names..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="directory-search-input"
              />
            </div>
          </div>

          <div className="table-wrapper">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Event Name</th>
                  <th>Event Type</th>
                  <th>Status</th>
                  <th style={{ width: '80px', textAlign: 'center' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredEvents.length > 0 ? (
                  filteredEvents.map((ev) => {
                    const isTech = ev.category?.toLowerCase() === 'technical';
                    const isDeleting = deletingId === ev.id;
                    return (
                      <tr key={ev.id}>
                        <td>
                          <strong>{ev.name}</strong>
                        </td>
                        <td>
                          <span
                            className={`department-tag ${
                              isTech ? 'cat-tech' : 'cat-non-tech'
                            }`}
                          >
                            {ev.category || 'Not Specified'}
                          </span>
                        </td>
                        <td>
                          <span className="status-pill status-pill-active">
                            <FiCheckCircle /> {ev.organizerName ? 'Completed' : 'Created'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => handleDeleteEvent(ev.id, ev.name)}
                            disabled={isDeleting}
                            title={`Delete event "${ev.name}"`}
                            style={{
                              background: 'rgba(239, 68, 68, 0.12)',
                              border: '1px solid rgba(239, 68, 68, 0.35)',
                              color: '#f87171',
                              borderRadius: '6px',
                              padding: '5px 8px',
                              cursor: isDeleting ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => {
                              if (!isDeleting) e.currentTarget.style.background = 'rgba(239, 68, 68, 0.25)';
                            }}
                            onMouseLeave={(e) => {
                              if (!isDeleting) e.currentTarget.style.background = 'rgba(239, 68, 68, 0.12)';
                            }}
                          >
                            {isDeleting ? (
                              <FiLoader className="spin-icon" size={13} />
                            ) : (
                              <FiTrash2 size={13} />
                            )}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="4" className="empty-table-cell">
                      {fetching ? 'Loading events...' : 'No events created yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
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

export default AddEvents;
