import React, { useState, useEffect } from 'react';
import {
  FiCalendar,
  FiMapPin,
  FiClock,
  FiUsers,
  FiUserCheck,
  FiSearch,
  FiLoader,
  FiFilter,
  FiDownload,
  FiX,
  FiBookOpen,
  FiMail,
} from 'react-icons/fi';
import * as XLSX from 'xlsx';
import adminService from '../services/adminService';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const ViewEvents = () => {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  // Registered students modal state
  const [activeModalEvent, setActiveModalEvent] = useState(null);
  const [modalRegistrations, setModalRegistrations] = useState([]);
  const [loadingModalRegs, setLoadingModalRegs] = useState(false);

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const data = await adminService.getAllEvents();
      setEvents(data || []);
    } catch (err) {
      console.error('Failed to fetch events:', err);
      setAlertMsg({ type: 'error', text: 'Failed to load events from backend server.' });
    } finally {
      setLoading(false);
    }
  };

  const handleOpenRegisteredStudents = async (event) => {
    setActiveModalEvent(event);
    setLoadingModalRegs(true);
    setModalRegistrations([]);

    try {
      let regs = [];
      try {
        regs = await adminService.getEventRegistrations(event.id);
      } catch (e) {
        // Fallback to query by event name if needed
        regs = await adminService.getRegistrations({ eventName: event.name });
      }
      setModalRegistrations(regs || []);
    } catch (err) {
      console.error('Failed to fetch registered students for event:', err);
      setAlertMsg({
        type: 'error',
        text: `Failed to load registered students for "${event.name}".`,
      });
    } finally {
      setLoadingModalRegs(false);
    }
  };

  const handleCloseModal = () => {
    setActiveModalEvent(null);
    setModalRegistrations([]);
  };

  const formatRegisteredDate = (dateVal) => {
    if (!dateVal) return 'N/A';
    try {
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return String(dateVal);
      return d.toLocaleString();
    } catch {
      return String(dateVal);
    }
  };

  const handleExportEventRegistrations = () => {
    if (!activeModalEvent || modalRegistrations.length === 0) return;

    try {
      const exportData = modalRegistrations.map((st, idx) => ({
        'S.No': idx + 1,
        'Student Name': st.studentName || '',
        'College Name': st.college || '',
        'Lot Name': st.lotName || 'N/A',
        'Email': st.email || '',
        'Registered Date': formatRegisteredDate(st.registeredAt),
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      worksheet['!cols'] = [
        { wch: 8 },
        { wch: 24 },
        { wch: 32 },
        { wch: 16 },
        { wch: 28 },
        { wch: 24 },
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');
      const safeName = activeModalEvent.name.replace(/[^a-zA-Z0-9_-]/g, '_');
      XLSX.writeFile(workbook, `${safeName}_Registered_Students.xlsx`);
    } catch (err) {
      console.error('Export failed:', err);
      setAlertMsg({ type: 'error', text: 'Failed to export registered students.' });
    }
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  const handleExport = async () => {
    try {
      const blob = await adminService.getEventsExport();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', 'events.xlsx');
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setAlertMsg({ type: 'error', text: 'Failed to export events.' });
    }
  };

  const filteredEvents = events.filter((ev) => {
    const matchesSearch =
      ev.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ev.venue?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (ev.description && ev.description.toLowerCase().includes(searchQuery.toLowerCase()));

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
    <div className="admin-page-container">
      {/* Header */}
      <div className="page-header-row-between">
        <div>
          <div className="page-header-badge">
            <FiCalendar />
            <span>Event Management</span>
          </div>
          <h1 className="page-main-title">View Events</h1>
          <p className="page-main-subtitle">
            Explore all registered intercollegiate competitions, venues, schedules, rules, and assigned staff coordinators.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            onClick={handleExport}
            className="admin-secondary-btn btn-sm-auto"
            title="Export to Excel (ID, Name, Max Participants, Time, Venue, Rules)"
          >
            <FiDownload />
            <span>Export</span>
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

      {/* Filter Bar */}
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
                <span
                  className={`event-category-badge ${
                    ev.category?.toLowerCase() === 'technical' ? 'cat-tech' : 'cat-non-tech'
                  }`}
                >
                  {ev.category || 'Event'}
                </span>

                {ev.status === 'PUBLISHED' || ev.organizerEmail ? (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      background: 'rgba(16, 185, 129, 0.15)',
                      color: '#34d399',
                      border: '1px solid rgba(16, 185, 129, 0.3)',
                      borderRadius: '6px',
                      padding: '2px 8px',
                      fontWeight: 600,
                    }}
                  >
                    Published
                  </span>
                ) : (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      background: 'rgba(245, 158, 11, 0.15)',
                      color: '#fbbf24',
                      border: '1px solid rgba(245, 158, 11, 0.3)',
                      borderRadius: '6px',
                      padding: '2px 8px',
                      fontWeight: 600,
                    }}
                  >
                    Pending Publication
                  </span>
                )}
              </div>

              {/* Event Name */}
              <h2 className="event-card-title">{ev.name}</h2>
              <p className="event-card-desc">{ev.description || 'No description provided.'}</p>

              <div className="event-card-details">
                {/* Venue */}
                <div className="event-detail-item">
                  <FiMapPin className="detail-icon icon-cyan" />
                  <span><strong>Venue:</strong> {ev.venue}</span>
                </div>

                {/* Event Time */}
                <div className="event-detail-item">
                  <FiClock className="detail-icon icon-amber" />
                  <span><strong>Time:</strong> {ev.time || 'Time TBA'}</span>
                </div>

                {/* Max Participants per College */}
                <div className="event-detail-item">
                  <FiUsers className="detail-icon icon-indigo" />
                  <span><strong>Max Students / College:</strong> {ev.maxParticipants ? `${ev.maxParticipants} students` : 'Open'}</span>
                </div>

                {/* Registered Students Count */}
                <div className="event-detail-item">
                  <FiUserCheck className="detail-icon icon-emerald" />
                  <span>
                    <strong>Registered Students:</strong>{' '}
                    <strong style={{ color: (ev.registeredCount || 0) > 0 ? '#10B981' : '#64748B' }}>
                      {ev.registeredCount || 0} students
                    </strong>
                  </span>
                </div>
              </div>

              {/* Rules - No background color, properly aligned list */}
              {renderEventRules(ev.rules)}

              {/* Assigned Staff Section */}
              <div className="event-staff-section" style={{ marginTop: '12px' }}>
                <div className="staff-section-label">
                  <FiUserCheck />
                  <span>Assigned Staff Coordinators:</span>
                </div>
                {ev.assignedStaff && ev.assignedStaff.length > 0 ? (
                  <div className="assigned-staff-tags">
                    {ev.assignedStaff.map((st) => (
                      <span key={st.id} className="assigned-staff-tag" title={st.email}>
                        👤 {st.name}
                      </span>
                    ))}
                  </div>
                ) : ev.organizingStaffName ? (
                  <div className="assigned-staff-tags">
                    <span className="assigned-staff-tag">👤 {ev.organizingStaffName}</span>
                  </div>
                ) : (
                  <span className="no-staff-assigned-text">
                    No staff coordinator assigned yet.
                  </span>
                )}
              </div>

              {/* Action Button: View Registered Students */}
              <div style={{ marginTop: '16px', paddingTop: '12px', borderTop: '1px solid #E2E8F0', display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  id={`view-registered-students-${ev.id}`}
                  onClick={() => handleOpenRegisteredStudents(ev)}
                  className="admin-primary-btn btn-sm-auto"
                >
                  <FiUsers size={14} />
                  <span>View Registered Students ({ev.registeredCount || 0})</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-events-state">
          <FiCalendar className="empty-icon" />
          <h3>No Events Found</h3>
          <p>Try clearing your search filters to display events.</p>
        </div>
      )}

      {/* ── REGISTERED STUDENTS MODAL ── */}
      {activeModalEvent && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(5px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '20px',
          }}
          onClick={handleCloseModal}
        >
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              borderRadius: '16px',
              maxWidth: '920px',
              width: '100%',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 45px rgba(27, 84, 181, 0.18)',
              overflow: 'hidden',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                padding: '18px 24px',
                borderBottom: '1px solid #E2E8F0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: '#F8FAFD',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                  <span
                    style={{
                      fontSize: '0.74rem',
                      color: 'var(--primary-blue)',
                      background: '#E8EEFB',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                    }}
                  >
                    {activeModalEvent.category || 'Event'}
                  </span>
                  <span style={{ fontSize: '0.8rem', color: '#64748B' }}>
                    Limit: <strong style={{ color: 'var(--primary-blue)' }}>{activeModalEvent.maxParticipants ? `${activeModalEvent.maxParticipants} students per college` : 'Open'}</strong>
                  </span>
                </div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#0F172A', margin: 0 }}>
                  Registered Students: {activeModalEvent.name}
                </h2>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <button
                  type="button"
                  onClick={handleExportEventRegistrations}
                  disabled={modalRegistrations.length === 0}
                  className="admin-success-btn btn-sm-auto"
                  title="Export to Excel"
                >
                  <FiDownload size={14} />
                  <span>Export</span>
                </button>

                <button
                  type="button"
                  onClick={handleCloseModal}
                  className="admin-secondary-btn btn-sm-auto"
                  style={{ padding: '6px 8px' }}
                  title="Close"
                >
                  <FiX size={16} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1, background: '#FFFFFF' }}>
              {loadingModalRegs ? (
                <div style={{ textAlign: 'center', padding: '40px 0', color: '#64748B' }}>
                  <FiLoader className="spin" size={28} />
                  <div style={{ marginTop: '12px', fontSize: '0.9rem' }}>Loading registered students...</div>
                </div>
              ) : modalRegistrations.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '48px 20px', color: '#64748B' }}>
                  <FiUsers size={40} style={{ color: '#94A3B8', marginBottom: '12px' }} />
                  <h3 style={{ fontSize: '1.1rem', color: '#1E293B', margin: '0 0 6px 0' }}>No Students Registered Yet</h3>
                  <p style={{ fontSize: '0.85rem', color: '#64748B', margin: 0 }}>
                    When colleges register students for "{activeModalEvent.name}", they will appear here.
                  </p>
                </div>
              ) : (
                <div className="table-responsive-wrapper">
                  <table className="admin-data-table" style={{ width: '100%' }}>
                    <thead>
                      <tr>
                        <th style={{ width: '50px' }}>S.No</th>
                        <th>Student Name</th>
                        <th>College Name</th>
                        <th>Lot Name</th>
                        <th>Email</th>
                        <th>Registered Date</th>
                      </tr>
                    </thead>
                    <tbody>
                      {modalRegistrations.map((st, idx) => (
                        <tr key={st.id || idx}>
                          <td>
                            <span className="sno-badge">{idx + 1}</span>
                          </td>
                          <td>
                            <strong style={{ color: '#0F172A' }}>{st.studentName}</strong>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <FiBookOpen size={13} style={{ color: 'var(--primary-blue)' }} />
                              <span style={{ color: '#334155' }}>{st.college}</span>
                            </div>
                          </td>
                          <td>
                            <span className="team-pill" style={{ fontWeight: 600 }}>
                              {st.lotName || 'N/A'}
                            </span>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.85rem', color: '#475569' }}>
                              {st.email || 'N/A'}
                            </span>
                          </td>
                          <td>
                            <span style={{ fontSize: '0.8rem', color: '#64748B' }}>
                              {formatRegisteredDate(st.registeredAt)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                padding: '14px 24px',
                borderTop: '1px solid #E2E8F0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: '#F8FAFD',
                fontSize: '0.82rem',
                color: '#475569',
              }}
            >
              <span>Total Registrations: <strong style={{ color: 'var(--primary-blue)' }}>{modalRegistrations.length}</strong></span>
              <button
                type="button"
                onClick={handleCloseModal}
                className="admin-secondary-btn btn-sm-auto"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ViewEvents;
