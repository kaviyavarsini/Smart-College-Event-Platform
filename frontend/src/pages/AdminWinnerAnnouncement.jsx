import React, { useState, useEffect } from 'react';
import {
  FiAward,
  FiCheckCircle,
  FiUsers,
  FiSend,
  FiLoader,
  FiRefreshCw,
  FiBookOpen,
  FiSearch,
  FiLayers,
  FiCalendar,
  FiCheck,
  FiFilter,
  FiClock,
  FiAlertTriangle,
  FiMail,
} from 'react-icons/fi';
import adminService from '../services/adminService';
import winnerService from '../services/winnerService';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const AdminWinnerAnnouncement = () => {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [selectedEvent, setSelectedEvent] = useState(null);

  // Marks overview data
  const [marksOverview, setMarksOverview] = useState([]);
  const [publishedWinners, setPublishedWinners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingOverview, setLoadingOverview] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Winner selection mode
  const [winnerMode, setWinnerMode] = useState(3); // 1, 3, 5, or custom number
  const [customCount, setCustomCount] = useState('3');

  // Search & Filter in complete marks list
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState('mark-desc'); // 'mark-desc' | 'mark-asc' | 'lot-asc'

  // Alerts & confirmation modal
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // 1. Fetch all events on load
  const loadEvents = async () => {
    setLoading(true);
    try {
      const fetchFn = adminService.getAllEvents || adminService.getEvents;
      const data = await fetchFn();
      const eventList = Array.isArray(data) ? data : [];
      setEvents(eventList);

      if (eventList.length > 0 && !selectedEventId) {
        setSelectedEventId(eventList[0].id);
        setSelectedEvent(eventList[0]);
      }
    } catch (err) {
      console.error('Failed to load events:', err);
      setAlertMsg({ type: 'error', text: 'Failed to load competitions list.' });
    } finally {
      setLoading(false);
    }
  };

  // 2. Fetch marks overview and published winners for selected event
  const loadEventData = async (eventId, currentEv) => {
    if (!eventId) return;
    setLoadingOverview(true);
    setAlertMsg({ type: '', text: '' });

    try {
      const [overviewData, publishedData] = await Promise.all([
        winnerService.getMarksOverview(eventId).catch(() => []),
        winnerService.getPublishedWinners(eventId).catch(() => []),
      ]);

      setMarksOverview(overviewData || []);
      setPublishedWinners(publishedData || []);
    } catch (err) {
      console.error('Failed to load marks overview:', err);
      setAlertMsg({ type: 'error', text: 'Failed to load evaluation marks for this competition.' });
    } finally {
      setLoadingOverview(false);
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    if (selectedEventId) {
      const ev = events.find((e) => e.id === Number(selectedEventId));
      setSelectedEvent(ev || null);
      loadEventData(selectedEventId, ev);
    }
  }, [selectedEventId, events]);

  const handleEventChange = (e) => {
    const id = Number(e.target.value);
    setSelectedEventId(id);
  };

  // Filtered and sorted LOTs with marks
  const lotsWithMarks = React.useMemo(() => {
    return marksOverview.filter((g) => g.mark !== null && g.mark !== undefined);
  }, [marksOverview]);

  const displayedMarks = React.useMemo(() => {
    let list = [...marksOverview];
    const q = search.trim().toLowerCase();

    if (q) {
      list = list.filter(
        (g) =>
          g.lotName.toLowerCase().includes(q) ||
          (g.collegeName && g.collegeName.toLowerCase().includes(q)) ||
          g.members?.some((m) => m.studentName.toLowerCase().includes(q) || m.rollNumber?.toLowerCase().includes(q))
      );
    }

    if (sortBy === 'mark-desc') {
      list.sort((a, b) => (b.mark ?? -1) - (a.mark ?? -1));
    } else if (sortBy === 'mark-asc') {
      list.sort((a, b) => (a.mark ?? 999) - (b.mark ?? 999));
    } else if (sortBy === 'lot-asc') {
      // Natural sort
      list.sort((a, b) => a.lotName.localeCompare(b.lotName, undefined, { numeric: true, sensitivity: 'base' }));
    }

    return list;
  }, [marksOverview, search, sortBy]);

  // Derive preview of selected winners based on current winnerMode
  const previewWinners = React.useMemo(() => {
    const sorted = [...lotsWithMarks].sort((a, b) => (b.mark ?? 0) - (a.mark ?? 0));
    const count = winnerMode > 0 ? winnerMode : 3;
    const topLots = sorted.slice(0, count);

    let rankCounter = 1;
    return topLots.map((lot, idx) => {
      if (idx > 0 && lot.mark !== topLots[idx - 1].mark) {
        rankCounter = idx + 1;
      }
      const prizeTitle =
        rankCounter === 1
          ? '1st Prize (Winner)'
          : rankCounter === 2
          ? '2nd Prize (Runner-up)'
          : rankCounter === 3
          ? '3rd Prize'
          : `${rankCounter}th Prize`;

      return {
        ...lot,
        rank: rankCounter,
        prizeTitle,
      };
    });
  }, [lotsWithMarks, winnerMode]);

  // Handle Winner Selection Count
  const handleSelectCount = (count) => {
    setWinnerMode(count);
    setCustomCount(String(count));
  };

  const handleCustomCountChange = (e) => {
    const val = e.target.value;
    setCustomCount(val);
    const n = parseInt(val, 10);
    if (!isNaN(n) && n > 0) {
      setWinnerMode(n);
    }
  };

  // Publish Winners
  const handlePublishWinners = async () => {
    if (!selectedEventId) return;

    if (previewWinners.length === 0) {
      setAlertMsg({
        type: 'error',
        text: 'Cannot publish winners: No evaluation marks have been entered for this competition yet.',
      });
      setShowConfirmModal(false);
      return;
    }

    setPublishing(true);
    setAlertMsg({ type: '', text: '' });

    try {
      const published = await winnerService.publishWinners({
        eventId: selectedEventId,
        topCount: winnerMode,
      });

      setPublishedWinners(published || []);
      setShowConfirmModal(false);

      const totalEmails = published.reduce((acc, w) => acc + (w.totalMembers || 0), 0);

      setAlertMsg({
        type: 'success',
        text: `Official Winners Announcement published successfully for "${selectedEvent?.name}"! Assigned prizes to ${published.length} winning LOT(s) and dispatched congratulation emails to ${totalEmails} student(s).`,
      });

      // Refresh overview
      loadEventData(selectedEventId, selectedEvent);
    } catch (err) {
      console.error('Failed to publish winners:', err);
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Failed to publish winners announcement. Please try again.';
      setAlertMsg({ type: 'error', text: errMsg });
    } finally {
      setPublishing(false);
      setShowConfirmModal(false);
    }
  };

  const isAlreadyPublished = publishedWinners.length > 0;
  const totalStudentsInPreview = previewWinners.reduce((acc, w) => acc + (w.totalMembers || 0), 0);

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      <div className="page-header-row-between">
        <div>
          <div
            className="page-header-badge"
            style={{
              background: '#FEF3C7',
              borderColor: '#FDE68A',
              color: '#92400E',
            }}
          >
            <FiAward />
            <span>Winner Declaration & Awards</span>
          </div>
          <h1 className="page-main-title">Winners Announcement</h1>
          <p className="page-main-subtitle">
            Inspect organizer evaluation marks, select Top 1, 3, 5, or custom LOT winners, and publish official results with automated congratulation emails.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            type="button"
            onClick={() => loadEventData(selectedEventId, selectedEvent)}
            className="refresh-stats-btn"
            title="Refresh marks overview"
            disabled={loadingOverview}
          >
            <FiRefreshCw className={loadingOverview ? 'spin-icon' : ''} />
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

      {/* Competition Selection & Status Banner */}
      <div className="competition-selector-bar">
        <div className="competition-select-group">
          <label style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0F172A' }}>
            Select Competition:
          </label>
          <select
            value={selectedEventId || ''}
            onChange={handleEventChange}
            className="competition-dropdown"
            disabled={loading}
          >
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.category || 'Technical'})
              </option>
            ))}
          </select>
        </div>

        <div className="competition-stat-pills">
          <span className="competition-stat-pill" style={{ color: '#1E293B', fontWeight: 700 }}>
            <FiLayers style={{ color: '#4F46E5' }} />
            <span>{marksOverview.length} Total LOTs</span>
          </span>
          <span className="competition-stat-pill" style={{ color: '#1E293B', fontWeight: 700 }}>
            <FiCheckCircle style={{ color: '#059669' }} />
            <span>{lotsWithMarks.length} Evaluated LOTs</span>
          </span>
          <span
            className="competition-stat-pill"
            style={{
              background: isAlreadyPublished ? '#ECFDF5' : '#FEF3C7',
              borderColor: isAlreadyPublished ? '#A7F3D0' : '#FDE68A',
              color: isAlreadyPublished ? '#065F46' : '#92400E',
              fontWeight: 800,
            }}
          >
            <FiAward />
            <span>
              {isAlreadyPublished
                ? `Published (${publishedWinners.length} Winners)`
                : 'Pending Announcement'}
            </span>
          </span>
        </div>
      </div>

      {/* Winner Selection & Publish Action Box */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '18px',
          padding: '1.5rem',
          marginBottom: '2rem',
          boxShadow: '0 8px 24px rgba(27, 84, 181, 0.06)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <FiAward size={22} style={{ color: 'var(--primary-blue, #1B54B5)' }} />
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)', margin: 0 }}>
                Select Winners for Official Announcement
              </h2>
            </div>
            <p style={{ fontSize: '0.85rem', color: '#334155', margin: '4px 0 0 0', fontWeight: 500 }}>
              Select the number of winning LOTs. Results apply to all students of that LOT. Email congratulatory alerts are sent upon publishing.
            </p>
          </div>

          {/* Quick Select Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#0F172A' }}>Select:</span>
            {[1, 3, 5].map((count) => (
              <button
                key={count}
                type="button"
                onClick={() => handleSelectCount(count)}
                style={{
                  background: winnerMode === count ? 'linear-gradient(135deg, #1B54B5, #3B82F6)' : '#FFFFFF',
                  color: winnerMode === count ? '#ffffff' : '#0F172A',
                  border: winnerMode === count ? '1.5px solid #1B54B5' : '1.5px solid #CBD5E1',
                  borderRadius: '10px',
                  padding: '6px 14px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: winnerMode === count ? '0 4px 12px rgba(27, 84, 181, 0.25)' : 'none',
                }}
              >
                Top {count}
              </button>
            ))}

            {/* Custom Count */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '6px' }}>
              <span style={{ fontSize: '0.82rem', color: '#1E293B', fontWeight: 700 }}>Custom:</span>
              <input
                type="number"
                min="1"
                max={lotsWithMarks.length || 100}
                value={customCount}
                onChange={handleCustomCountChange}
                style={{
                  width: '56px',
                  padding: '6px 8px',
                  borderRadius: '8px',
                  border: '1.5px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: 'var(--primary-blue, #1B54B5)',
                  fontSize: '0.9rem',
                  fontWeight: 800,
                  textAlign: 'center',
                  outline: 'none',
                }}
              />
            </div>
          </div>
        </div>

        {/* Live Preview of Selected Winners */}
        <div style={{ marginBottom: '1.5rem' }}>
          <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--primary-blue, #1B54B5)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: '10px' }}>
            Live Announcement Preview ({previewWinners.length} Selected Winning LOTs &bull; {totalStudentsInPreview} Total Students):
          </div>

          {previewWinners.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '2rem',
                color: '#334155',
                background: '#F8FAFC',
                borderRadius: '12px',
                border: '1.5px dashed #CBD5E1',
                fontWeight: 600,
              }}
            >
              No evaluated LOTs available to preview. Organizers must enter marks first.
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                gap: '12px',
              }}
            >
              {previewWinners.map((win) => {
                const isGold = win.rank === 1;
                const isSilver = win.rank === 2;
                const isBronze = win.rank === 3;

                return (
                  <div
                    key={win.lotName}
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
                        : '1.5px solid #CBD5E1',
                      borderRadius: '14px',
                      padding: '14px',
                      position: 'relative',
                      boxShadow: isGold ? '0 4px 12px rgba(245, 158, 11, 0.15)' : '0 2px 6px rgba(0,0,0,0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span
                        style={{
                          fontWeight: 800,
                          fontSize: '0.85rem',
                          color: isGold ? '#78350F' : isSilver ? '#0F172A' : isBronze ? '#7C2D12' : '#0F172A',
                        }}
                      >
                        {isGold ? '🥇 ' : isSilver ? '🥈 ' : isBronze ? '🥉 ' : `#${win.rank} `}
                        {win.prizeTitle}
                      </span>
                      <span
                        style={{
                          background: '#E8EEFB',
                          border: '1px solid #BFDBFE',
                          padding: '3px 8px',
                          borderRadius: '8px',
                          fontSize: '0.9rem',
                          fontWeight: 800,
                          color: 'var(--primary-blue, #1B54B5)',
                        }}
                      >
                        {win.mark} Marks
                      </span>
                    </div>

                    <h4 style={{ margin: '8px 0 2px 0', fontSize: '1.05rem', fontWeight: 800, color: '#0F172A' }}>
                      {win.lotName}
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.8rem', color: '#1E293B', fontWeight: 600 }}>
                      {win.collegeName || 'Inter-College Delegation'}
                    </p>

                    <div style={{ marginTop: '10px', borderTop: '1px solid rgba(0, 0, 0, 0.08)', paddingTop: '8px' }}>
                      <div style={{ fontSize: '0.74rem', color: '#334155', marginBottom: '2px', fontWeight: 700 }}>
                        Winning Members ({win.totalMembers}):
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#0F172A', lineHeight: 1.35, fontWeight: 600 }}>
                        {win.members?.map((m) => m.studentName).join(', ')}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Publish Action Button */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderTop: '1px solid #E2E8F0', paddingTop: '1.25rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FiMail style={{ color: 'var(--primary-blue, #1B54B5)', flexShrink: 0 }} />
            <span style={{ fontSize: '0.82rem', color: '#334155', fontWeight: 500 }}>
              Publishing will declare results, email all <strong style={{ color: '#0F172A' }}>{totalStudentsInPreview}</strong> winning student(s), and dispatch <strong style={{ color: '#0F172A' }}>Participation Certificate PDFs</strong> to all confirmed attendees.
            </span>
          </div>

          <button
            type="button"
            onClick={() => setShowConfirmModal(true)}
            disabled={publishing || previewWinners.length === 0}
            className="save-lot-mark-btn"
            style={{
              background: 'linear-gradient(135deg, #1B54B5, #547EEB)',
              color: '#FFFFFF',
              fontWeight: 800,
              fontSize: '0.95rem',
              padding: '12px 24px',
              borderRadius: '12px',
              boxShadow: '0 4px 16px rgba(27, 84, 181, 0.3)',
              cursor: previewWinners.length === 0 ? 'not-allowed' : 'pointer',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            {publishing ? (
              <>
                <FiLoader className="spin-icon" size={18} />
                <span>Publishing & Sending Emails...</span>
              </>
            ) : (
              <>
                <FiSend size={18} />
                <span>
                  {isAlreadyPublished ? 'Republish Winners Announcement' : 'Publish Winners Announcement'}
                </span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Complete Marks List Entered by Organizers */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
          <div>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)', margin: 0 }}>
              Complete Evaluation Marks List
            </h3>
            <p style={{ fontSize: '0.84rem', color: '#334155', margin: '2px 0 0 0', fontWeight: 500 }}>
              All LOTs and participant records entered by organizers for "{selectedEvent?.name}".
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            {/* Search */}
            <div className="search-input-wrapper" style={{ minWidth: '220px' }}>
              <FiSearch className="search-icon" />
              <input
                type="text"
                placeholder="Search LOT, College, Student..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="filter-search-input"
              />
            </div>

            {/* Sort Dropdown */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <FiFilter style={{ color: '#475569' }} />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  background: '#FFFFFF',
                  color: '#0F172A',
                  border: '1.5px solid #CBD5E1',
                  borderRadius: '8px',
                  padding: '6px 12px',
                  fontSize: '0.85rem',
                  outline: 'none',
                  cursor: 'pointer',
                  fontWeight: 700,
                }}
              >
                <option value="mark-desc">Marks: High to Low</option>
                <option value="mark-asc">Marks: Low to High</option>
                <option value="lot-asc">LOT Order (Lot 1, Lot 2...)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table of Marks */}
        <div className="table-card-container">
          <div className="table-wrapper">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th style={{ width: '80px' }}>Rank</th>
                  <th>LOT Name</th>
                  <th>College Name</th>
                  <th>LOT Mark</th>
                  <th>Members Status</th>
                  <th>Student Members</th>
                  <th>Award Status</th>
                </tr>
              </thead>
              <tbody>
                {loadingOverview ? (
                  <tr>
                    <td colSpan="7" className="empty-table-cell">
                      <FiLoader className="spin-icon" /> Loading complete marks overview...
                    </td>
                  </tr>
                ) : displayedMarks.length > 0 ? (
                  displayedMarks.map((g) => {
                    const isSelectedWinner = previewWinners.some(
                      (w) => w.lotName.toLowerCase() === g.lotName.toLowerCase()
                    );
                    const matchedWinner = previewWinners.find(
                      (w) => w.lotName.toLowerCase() === g.lotName.toLowerCase()
                    );

                    return (
                      <tr
                        key={g.lotName}
                        style={{
                          background: isSelectedWinner ? 'rgba(27, 84, 181, 0.04)' : undefined,
                        }}
                      >
                        {/* Rank */}
                        <td>
                          {g.mark !== null && g.mark !== undefined ? (
                            <span
                              className="sno-badge"
                              style={{
                                background:
                                  g.rank === 1
                                    ? '#FEF3C7'
                                    : g.rank === 2
                                    ? '#F1F5F9'
                                    : g.rank === 3
                                    ? '#FFEDD5'
                                    : undefined,
                                color:
                                  g.rank === 1
                                    ? '#78350F'
                                    : g.rank === 2
                                    ? '#0F172A'
                                    : g.rank === 3
                                    ? '#7C2D12'
                                    : undefined,
                                fontWeight: 800,
                              }}
                            >
                              {g.rank === 1 ? '🥇 1st' : g.rank === 2 ? '🥈 2nd' : g.rank === 3 ? '🥉 3rd' : `#${g.rank}`}
                            </span>
                          ) : (
                            <span style={{ color: '#475569', fontSize: '0.82rem', fontWeight: 600 }}>Unrated</span>
                          )}
                        </td>

                        {/* LOT Name */}
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ color: '#0F172A', fontSize: '0.92rem' }}>{g.lotName}</strong>
                            {isSelectedWinner && (
                              <span
                                style={{
                                  background: '#E8EEFB',
                                  color: 'var(--primary-blue, #1B54B5)',
                                  border: '1px solid #BFDBFE',
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: '6px',
                                }}
                              >
                                Selected
                              </span>
                            )}
                          </div>
                        </td>

                        {/* College */}
                        <td>
                          <div className="college-cell" title={g.collegeName} style={{ color: '#1E293B', fontWeight: 500 }}>
                            <FiBookOpen className="inline-icon" /> {g.collegeName || 'N/A'}
                          </div>
                        </td>

                        {/* Mark */}
                        <td>
                          {g.mark !== null && g.mark !== undefined ? (
                            <span
                              className="mark-badge"
                              style={{
                                fontWeight: 800,
                                fontSize: '0.95rem',
                                color: g.mark >= 75 ? '#047857' : '#B45309',
                              }}
                            >
                              {g.mark}
                            </span>
                          ) : (
                            <span style={{ color: '#475569', fontSize: '0.82rem', fontStyle: 'italic', fontWeight: 600 }}>
                              Pending
                            </span>
                          )}
                        </td>

                        {/* Members count & Attendance */}
                        <td>
                          <div style={{ fontSize: '0.82rem' }}>
                            <span style={{ color: '#0F172A', fontWeight: 700 }}>{g.totalMembers} members</span>
                            <div style={{ color: '#334155', fontSize: '0.78rem', marginTop: '2px', fontWeight: 600 }}>
                              <span style={{ color: '#047857', fontWeight: 700 }}>{g.presentCount || 0} P</span>
                              {' / '}
                              <span style={{ color: '#B91C1C', fontWeight: 700 }}>{g.absentCount || 0} A</span>
                            </div>
                          </div>
                        </td>

                        {/* Student Members */}
                        <td>
                          <div style={{ fontSize: '0.82rem', color: '#1E293B', fontWeight: 500, maxWidth: '300px' }}>
                            {g.members?.map((m) => m.studentName).join(', ')}
                          </div>
                        </td>

                        {/* Award Status */}
                        <td>
                          {isSelectedWinner && matchedWinner ? (
                            <span
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                background: '#E8EEFB',
                                border: '1px solid #BFDBFE',
                                color: 'var(--primary-blue, #1B54B5)',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                padding: '3px 8px',
                                borderRadius: '8px',
                              }}
                            >
                              <FiAward size={12} />
                              <span>{matchedWinner.prizeTitle}</span>
                            </span>
                          ) : (
                            <span style={{ color: '#475569', fontSize: '0.8rem', fontWeight: 600 }}>Participant</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan="7" className="empty-table-cell">
                      No LOT evaluation records found for this competition.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '20px',
          }}
        >
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '20px',
              maxWidth: '520px',
              width: '100%',
              padding: '2rem',
              boxShadow: '0 25px 60px rgba(0, 0, 0, 0.25)',
            }}
          >
            <div style={{ textAlign: 'center', marginBottom: '1.25rem' }}>
              <div
                style={{
                  width: '56px',
                  height: '56px',
                  borderRadius: '50%',
                  background: 'rgba(27, 84, 181, 0.1)',
                  border: '1px solid rgba(27, 84, 181, 0.25)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '0 auto 12px auto',
                  color: 'var(--primary-blue, #1B54B5)',
                  fontSize: '1.75rem',
                }}
              >
                <FiAward />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)', margin: 0 }}>
                Confirm Winner Announcement
              </h2>
              <p style={{ fontSize: '0.88rem', color: '#334155', marginTop: '6px' }}>
                You are about to declare official winners for <strong style={{ color: '#0F172A' }}>{selectedEvent?.name}</strong>.
              </p>
            </div>

            <div
              style={{
                background: '#F8FAFC',
                border: '1.5px solid #CBD5E1',
                borderRadius: '12px',
                padding: '1rem',
                marginBottom: '1.5rem',
                fontSize: '0.88rem',
                color: '#0F172A',
                lineHeight: 1.6,
              }}
            >
              <div>
                🏆 <strong>{previewWinners.length} Winning LOT(s)</strong> selected.
              </div>
              <div>
                📩 <strong>{totalStudentsInPreview} Congratulation Email(s)</strong> will be dispatched to winners.
              </div>
              <div>
                📜 <strong>Participation Certificate PDFs</strong> will be automatically generated & emailed to every participant with confirmed attendance.
              </div>
              <div>
                🌐 Results will become <strong>visible to all students and visitors</strong> on the platform.
              </div>
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                disabled={publishing}
                className="admin-secondary-btn btn-sm-auto"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handlePublishWinners}
                disabled={publishing}
                className="admin-primary-btn"
                style={{
                  background: 'linear-gradient(135deg, #1B54B5, #547EEB)',
                  color: '#FFFFFF',
                  fontWeight: 800,
                  padding: '8px 20px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {publishing ? <FiLoader className="spin-icon" /> : <FiCheck />}
                <span>Confirm & Publish</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminWinnerAnnouncement;
