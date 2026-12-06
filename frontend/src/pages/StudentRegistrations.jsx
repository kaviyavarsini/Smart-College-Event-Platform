import React, { useState, useEffect } from 'react';
import {
  FiUsers,
  FiSearch,
  FiFilter,
  FiDownload,
  FiLoader,
  FiCheckCircle,
  FiXCircle,
  FiRefreshCw,
  FiBookOpen,
} from 'react-icons/fi';
import participantService from '../services/participantService';
import adminService from '../services/adminService';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const StudentRegistrations = () => {
  const [registrations, setRegistrations] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('ALL');
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  const loadData = async () => {
    setLoading(true);
    setAlertMsg({ type: '', text: '' });
    try {
      // 1. Fetch participant records from shared participantService (real database data)
      const data = await participantService.getParticipants({
        search: '',
        eventName: eventFilter,
      });
      setRegistrations(Array.isArray(data) ? data : []);

      // 2. Fetch events from adminService + participantService for the dropdown
      const [adminEvents, participantEvents] = await Promise.all([
        adminService.getAllEvents().catch(() => []),
        participantService.getParticipantEvents().catch(() => []),
      ]);

      const allEventNames = Array.from(
        new Set([
          ...adminEvents.map((e) => e.name),
          ...participantEvents,
        ])
      ).filter(Boolean);

      setEvents(allEventNames);
    } catch (err) {
      console.error('Error fetching registrations:', err);
      setAlertMsg({ type: 'error', text: 'Failed to fetch student registrations.' });
      setRegistrations([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [eventFilter]);

  // Automatic client-side filtering over real database records on every keystroke
  const filteredRegistrations = registrations.filter((reg) => {
    if (!search || !search.trim()) return true;
    const q = search.toLowerCase().trim();
    return (
      (reg.studentName && reg.studentName.toLowerCase().includes(q)) ||
      (reg.collegeName && reg.collegeName.toLowerCase().includes(q)) ||
      (reg.lotName && reg.lotName.toLowerCase().includes(q)) ||
      (reg.eventName && reg.eventName.toLowerCase().includes(q)) ||
      (reg.department && reg.department.toLowerCase().includes(q)) ||
      (reg.rollNumber && reg.rollNumber.toLowerCase().includes(q)) ||
      (reg.email && reg.email.toLowerCase().includes(q)) ||
      (reg.attendanceStatus && reg.attendanceStatus.toLowerCase().includes(q))
    );
  });

  const handleExport = () => {
    try {
      if (filteredRegistrations.length === 0) {
        setAlertMsg({ type: 'error', text: 'No registration data to export.' });
        return;
      }
      participantService.exportToExcel(filteredRegistrations, 'Student_Registrations.xlsx');
      setAlertMsg({
        type: 'success',
        text: 'Student registrations exported successfully to "Student_Registrations.xlsx".',
      });
    } catch (err) {
      console.error('Export failed', err);
      setAlertMsg({ type: 'error', text: 'Failed to export registrations.' });
    }
  };

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      <div className="page-header-row-between">
        <div>
          <div className="page-header-badge">
            <FiUsers />
            <span>Participant Records</span>
          </div>
          <h1 className="page-main-title">Student Registrations</h1>
          <p className="page-main-subtitle">
            View student participants, college affiliations, lots, attendance status, competitions, and marks.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={handleExport}
            className="admin-secondary-btn btn-sm-auto"
            title="Export to Excel"
            disabled={loading || filteredRegistrations.length === 0}
          >
            <FiDownload />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={loadData}
            className="refresh-stats-btn"
            title="Refresh list"
            disabled={loading}
          >
            <FiRefreshCw className={loading ? 'spin-icon' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {alertMsg.text && (
        <Alert
          type={alertMsg.type}
          message={alertMsg.text}
          onClose={() => setAlertMsg({ type: '', text: '' })}
        />
      )}

      {/* Filter and Search Bar (Automatic Keystroke Search - No Search Button) */}
      <div className="filter-search-card">
        <div className="search-input-wrapper flex-1">
          <FiSearch className="search-icon" />
          <input
            type="text"
            placeholder="Search participants by name, college, lot, event, roll no..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="filter-search-input"
          />
        </div>

        <div className="filter-dropdown-wrapper">
          <FiFilter className="dropdown-icon" />
          <select
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="filter-select-input"
          >
            <option value="ALL">All Events</option>
            {events.map((eventName) => (
              <option key={eventName} value={eventName}>
                {eventName}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Registrations Table (7 Columns: S.No, Student Name, College Name, Lot Name, Attendance Status, Event Name, Mark) */}
      <div className="table-card-container">
        <div className="table-wrapper">
          <table className="admin-data-table">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>S.No</th>
                <th>Student Name</th>
                <th>College Name</th>
                <th>Lot Name</th>
                <th>Attendance Status</th>
                <th>Event Name</th>
                <th style={{ width: '90px' }}>Mark</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="7" className="empty-table-cell">
                    <FiLoader className="spin-icon" /> Loading student registrations...
                  </td>
                </tr>
              ) : filteredRegistrations.length > 0 ? (
                filteredRegistrations.map((reg, idx) => {
                  const statusVal = reg.attendanceStatus;
                  const sLower = statusVal ? statusVal.trim().toLowerCase() : '';
                  const isPresent = sLower === 'present';
                  const isAbsent = sLower === 'absent';
                  const isUnknown = !isPresent && !isAbsent;
                  const rowKey = `${reg.id}_${reg.eventId || reg.eventName || idx}`;

                  return (
                    <tr key={rowKey}>
                      {/* 1. S.No */}
                      <td>
                        <span className="sno-badge">{idx + 1}</span>
                      </td>

                      {/* 2. Student Name */}
                      <td>
                        <div className="staff-cell-name">
                          <div className="staff-cell-avatar">
                            {reg.studentName?.charAt(0) || 'S'}
                          </div>
                          <div>
                            <strong>{reg.studentName}</strong>
                          </div>
                        </div>
                      </td>

                      {/* 3. College Name */}
                      <td>
                        <div className="college-cell" title={reg.collegeName}>
                          <FiBookOpen className="inline-icon" /> {reg.collegeName}
                        </div>
                      </td>

                      {/* 4. Lot Name */}
                      <td>
                        <span className="team-pill" style={{ fontWeight: 600 }}>
                          {reg.lotName || '-'}
                        </span>
                      </td>

                      {/* 5. Attendance Status — visually differentiated Present vs. Absent */}
                      <td>
                        <span
                          style={{
                            background: isUnknown
                              ? 'rgba(148, 163, 184, 0.12)'
                              : isPresent
                              ? 'var(--success-bg, rgba(16, 185, 129, 0.12))'
                              : 'var(--error-bg, rgba(244, 63, 94, 0.12))',
                            color: isUnknown
                              ? '#94a3b8'
                              : isPresent
                              ? 'var(--success-text, #34d399)'
                              : 'var(--error-text, #fb7185)',
                            border: `1px solid ${
                              isUnknown
                                ? 'rgba(148, 163, 184, 0.25)'
                                : isPresent
                                ? 'var(--success-border, rgba(16, 185, 129, 0.3))'
                                : 'var(--error-border, rgba(244, 63, 94, 0.35))'
                            }`,
                            padding: '4px 10px',
                            borderRadius: '20px',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                          }}
                        >
                          {isPresent && <FiCheckCircle />}
                          {isAbsent && <FiXCircle />}
                          {isUnknown ? (statusVal || '-') : statusVal}
                        </span>
                      </td>

                      {/* 6. Event Name */}
                      <td>
                        <strong className="event-name-highlight">{reg.eventName}</strong>
                      </td>

                      {/* 7. Mark */}
                      <td>
                        <span
                          className="mark-badge"
                          style={{
                            fontWeight: 700,
                            fontSize: '0.9rem',
                            color: reg.mark >= 75 ? '#34d399' : '#fcd34d',
                          }}
                        >
                          {reg.mark !== undefined && reg.mark !== null ? reg.mark : '-'}
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="7" className="empty-table-cell">
                    No student registrations found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default StudentRegistrations;
