import React, { useState, useEffect } from 'react';
import {
  FiUserCheck,
  FiUser,
  FiCalendar,
  FiSend,
  FiLoader,
  FiMail,
  FiMapPin,
  FiClock,
  FiTrash2,
  FiAlertCircle,
  FiInfo,
} from 'react-icons/fi';
import adminService from '../services/adminService';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const AssignStaff = () => {
  const [staffList, setStaffList] = useState([]);
  const [eventList, setEventList] = useState([]);
  const [assignments, setAssignments] = useState([]);

  const [selectedStaffId, setSelectedStaffId] = useState('');
  const [selectedEventId, setSelectedEventId] = useState('');
  const [role, setRole] = useState('Event Lead / Coordinator');

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [serverError, setServerError] = useState('');
  const [serverSuccess, setServerSuccess] = useState('');
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success',
    title: '',
    message: '',
  });

  const loadData = async () => {
    setFetching(true);
    try {
      const [staffData, eventData, assignmentData] = await Promise.all([
        adminService.getAllStaff(),
        adminService.getAllEvents(),
        adminService.getAllAssignments(),
      ]);
      setStaffList(staffData);
      setEventList(eventData);

      // Deduplicate assignments by id (and fallback staffId-eventId) to guarantee no duplicate rows
      const uniqueAssignments = Array.isArray(assignmentData)
        ? Array.from(
            new Map(
              assignmentData.map((item) => [
                item.id != null ? String(item.id) : `${item.staffId}-${item.eventId}`,
                item,
              ])
            ).values()
          )
        : [];
      setAssignments(uniqueAssignments);
    } catch (err) {
      console.error('Error fetching assignment data:', err);
      setServerError('Failed to load staff or events from server.');
    } finally {
      setFetching(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAssign = async (e) => {
    e.preventDefault();
    setServerError('');
    setServerSuccess('');

    if (!selectedStaffId) {
      setServerError('Please select a staff member.');
      return;
    }
    if (!selectedEventId) {
      setServerError('Please select an event.');
      return;
    }

    setLoading(true);
    try {
      const result = await adminService.assignStaff({
        staffId: selectedStaffId,
        eventId: selectedEventId,
        role: role.trim() || 'Event Coordinator',
      });

      const selectedStaff = staffList.find((s) => String(s.id) === String(selectedStaffId));
      const selectedEvent = eventList.find((ev) => String(ev.id) === String(selectedEventId));

      const successMsg = `Staff member "${selectedStaff?.name || 'Staff'}" was successfully assigned to "${selectedEvent?.name || 'Event'}". An email notification has been dispatched to ${selectedStaff?.email}.`;
      setServerSuccess(successMsg);
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Staff Assigned Successfully',
        message: successMsg,
      });

      // Reset dropdowns
      setSelectedStaffId('');
      setSelectedEventId('');
      setRole('Event Lead / Coordinator');

      // Refresh assignments
      loadData();
    } catch (err) {
      const errorMsg = err.response?.status === 409
        ? (err.response?.data?.message || 'This staff member is already assigned to the selected event.')
        : (err.response?.data?.message || 'Failed to assign staff member. Please try again.');

      setServerError(errorMsg);
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Assignment Failed',
        message: errorMsg,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveAssignment = async (id, staffName, eventName) => {
    if (!window.confirm(`Remove assignment for ${staffName} from ${eventName}?`)) return;

    try {
      await adminService.removeAssignment(id);
      const successMsg = `Assignment for "${staffName}" from "${eventName}" was removed.`;
      setServerSuccess(successMsg);
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Assignment Removed',
        message: successMsg,
      });
      loadData();
    } catch (err) {
      const errorMsg = err.response?.data?.message || 'Failed to remove assignment.';
      setServerError(errorMsg);
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Removal Failed',
        message: errorMsg,
      });
    }
  };

  // Find currently selected staff/event details for live preview
  const activeStaff = staffList.find((s) => String(s.id) === String(selectedStaffId));
  const activeEvent = eventList.find((ev) => String(ev.id) === String(selectedEventId));

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      <div className="page-header-block">
        <div className="page-header-badge">
          <FiUserCheck />
          <span>Staff Coordination</span>
        </div>
        <h1 className="page-main-title">Assign Staff to Event</h1>
        <p className="page-main-subtitle">
          Map faculty coordinators and organizers to events. An automated assignment notification email will be dispatched to the staff member's registered email address.
        </p>
      </div>

      {serverSuccess && <Alert type="success" message={serverSuccess} />}
      {serverError && <Alert type="error" message={serverError} />}

      <div className="assign-grid-layout">
        {/* Left Column: Assignment Form */}
        <div className="form-card-container">
          <div className="card-top-header">
            <h2 className="card-inner-title">
              <FiUserCheck className="card-title-icon" />
              <span>Assignment Console</span>
            </h2>
            <span className="card-subtitle-hint">Select staff name and target event</span>
          </div>

          <form onSubmit={handleAssign} className="admin-custom-form" noValidate>
            {/* 1. Staff Dropdown */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="select-staff">
                Staff Name *
              </label>
              <div className="field-input-box">
                <FiUser className="field-icon" />
                <select
                  id="select-staff"
                  className="field-input field-select"
                  value={selectedStaffId}
                  onChange={(e) => setSelectedStaffId(e.target.value)}
                  disabled={loading || fetching}
                >
                  <option value="">-- Choose Staff Member by Name --</option>
                  {staffList.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.name} ({staff.email})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 2. Event Dropdown */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="select-event">
                Event Name *
              </label>
              <div className="field-input-box">
                <FiCalendar className="field-icon" />
                <select
                  id="select-event"
                  className="field-input field-select"
                  value={selectedEventId}
                  onChange={(e) => setSelectedEventId(e.target.value)}
                  disabled={loading || fetching}
                >
                  <option value="">-- Choose Event by Name --</option>
                  {eventList.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {ev.name} ({ev.venue})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 3. Role / Designation */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="assign-role">
                Assignment Role / Responsibilities
              </label>
              <div className="field-input-box">
                <FiInfo className="field-icon" />
                <input
                  type="text"
                  id="assign-role"
                  className="field-input"
                  placeholder="Enter organizing staff name"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            {/* Email Dispatch Info Banner */}
            {activeStaff && (
              <div className="email-dispatch-notice">
                <FiMail className="notice-icon" />
                <div>
                  <strong>Automated Email Notification:</strong>
                  <p>
                    An official assignment email will be sent to{' '}
                    <span className="highlight-email">{activeStaff.email}</span> with venue and schedule details.
                  </p>
                </div>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              className="admin-primary-btn"
              id="assign-staff-submit-btn"
              disabled={loading || !selectedStaffId || !selectedEventId}
            >
              {loading ? (
                <>
                  <FiLoader className="spin-icon" />
                  <span>Assigning & Sending Notification Email...</span>
                </>
              ) : (
                <>
                  <FiSend />
                  <span>Assign Staff</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>

      {/* ACTIVE ASSIGNMENTS TABLE */}
      <div className="active-assignments-section">
        <div className="section-title-wrap">
          <FiUserCheck className="section-icon" />
          <h2>Active Staff & Event Assignments ({assignments.length})</h2>
        </div>

        <div className="table-wrapper">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th>Staff Coordinator</th>
                <th>Assigned Event</th>
                <th>Venue & Schedule</th>
                <th>Role</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {assignments.length > 0 ? (
                assignments.map((as) => (
                  <tr key={as.id}>
                    <td>
                      <div className="staff-cell-name">
                        <div className="staff-cell-avatar">
                          {as.staffName?.charAt(0) || 'S'}
                        </div>
                        <div>
                          <strong>{as.staffName}</strong>
                          <div className="contact-cell-email">{as.staffEmail}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <strong className="event-name-highlight">{as.eventName}</strong>
                    </td>
                    <td>
                      <div className="venue-cell"><FiMapPin /> {as.eventVenue || as.venue || 'TBA'}</div>
                      <div className="date-cell"><FiClock /> {as.eventTime || as.time || 'Time TBA'}</div>
                    </td>
                    <td>
                      <span className="role-pill">{as.role || 'Event Coordinator'}</span>
                    </td>
                    <td>
                      <button
                        onClick={() =>
                          handleRemoveAssignment(as.id, as.staffName, as.eventName)
                        }
                        className="delete-action-btn"
                        title="Remove Assignment"
                      >
                        <FiTrash2 />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="5" className="empty-table-cell">
                    {fetching ? 'Loading assignments...' : 'No staff members assigned to events yet.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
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

export default AssignStaff;
