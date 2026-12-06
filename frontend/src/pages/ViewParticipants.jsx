import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiUsers,
  FiSearch,
  FiDownload,
  FiLoader,
  FiCheckCircle,
  FiXCircle,
  FiRefreshCw,
  FiBookOpen,
  FiEdit2,
  FiEdit3,
  FiCheck,
  FiX,
  FiLock,
  FiCamera,
  FiAward,
  FiArrowRight,
  FiArrowLeft,
  FiLayers,
  FiCheckSquare,
  FiTrendingUp,
} from 'react-icons/fi';
import participantService from '../services/participantService';
import organizerService from '../services/organizerService';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const ViewParticipants = () => {
  const navigate = useNavigate();

  // Navigation tabs
  const [activeTab, setActiveTab] = useState('lot-marking'); // 'lot-marking' | 'results' | 'all-participants'

  // Competition / Event selection
  const [assignedEvents, setAssignedEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);

  // LOT-based data
  const [lotGroups, setLotGroups] = useState([]);
  const [loadingLots, setLoadingLots] = useState(false);
  const [lotMarkInputs, setLotMarkInputs] = useState({});
  const [savingLotName, setSavingLotName] = useState(null);
  const [activeLotIndex, setActiveLotIndex] = useState(0);

  // All Participants data (for table view)
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success', // 'success' | 'error' | 'info' | 'warning'
    title: '',
    message: '',
    showCancel: false,
    confirmText: 'OK',
    cancelText: 'Cancel',
    onConfirm: null,
  });

  // Top-N filter state (table view)
  const [topN, setTopN] = useState('');

  // Attendance update state
  const [updatingAttendanceKey, setUpdatingAttendanceKey] = useState(null);
  const [updatingAttendanceTarget, setUpdatingAttendanceTarget] = useState(null);

  // Mark inline-editing state (table view fallback)
  const [editingKey, setEditingKey] = useState(null);
  const [markInput, setMarkInput] = useState('');
  const [savingKey, setSavingKey] = useState(null);

  // Ref to track card elements for smooth scrolling
  const lotCardRefs = useRef({});

  // 1. Fetch available competitions/events for this organizer
  const loadEvents = async () => {
    try {
      const [assigned, my] = await Promise.all([
        organizerService.getAssignedEvents().catch(() => []),
        organizerService.getMyEvents().catch(() => []),
      ]);

      const map = new Map();
      [...(assigned || []), ...(my || [])].forEach((ev) => {
        if (ev && ev.id && !map.has(ev.id)) {
          map.set(ev.id, ev);
        }
      });

      const uniqueEvents = Array.from(map.values());
      setAssignedEvents(uniqueEvents);

      if (uniqueEvents.length > 0 && !selectedEventId) {
        setSelectedEventId(uniqueEvents[0].id);
        setSelectedEvent(uniqueEvents[0]);
      }
    } catch (err) {
      console.error('Failed to load organizer events', err);
    }
  };

  // 2. Fetch LOT groups for the selected competition
  const loadLotGroups = async (eventId, eventObj) => {
    if (!eventId) return;
    setLoadingLots(true);
    try {
      const groups = await organizerService.getCompetitionLotGroups({
        eventId,
        eventName: eventObj ? eventObj.name : undefined,
      });

      setLotGroups(groups || []);

      // Initialize lot mark inputs
      const initialInputs = {};
      (groups || []).forEach((g) => {
        initialInputs[g.lotName] =
          g.mark !== undefined && g.mark !== null ? String(g.mark) : '';
      });
      setLotMarkInputs(initialInputs);
    } catch (err) {
      console.error('Failed to load LOT groups', err);
      setAlertMsg({
        type: 'error',
        text: 'Failed to load LOT groups for the selected competition.',
      });
    } finally {
      setLoadingLots(false);
    }
  };

  // 3. Fetch all participants for table view
  const loadData = async () => {
    setLoading(true);
    try {
      const participantData = await organizerService.getParticipants({});
      setParticipants(participantData || []);
    } catch (err) {
      console.error('Failed to load participants', err);
      setAlertMsg({ type: 'error', text: 'Failed to load participant data.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEvents();
    loadData();
  }, []);

  useEffect(() => {
    if (selectedEventId) {
      const ev = assignedEvents.find((e) => e.id === Number(selectedEventId));
      setSelectedEvent(ev || null);
      loadLotGroups(selectedEventId, ev);
    }
  }, [selectedEventId, assignedEvents]);

  // Handle Competition Change
  const handleCompetitionChange = (e) => {
    const newId = Number(e.target.value);
    setSelectedEventId(newId);
    setActiveLotIndex(0);
    setAlertMsg({ type: '', text: '' });
  };

  // Execute saving mark for ONE LOT after confirmation
  const executeSaveLotMark = async (lotGroup, index, moveToNext, num) => {
    setSavingLotName(lotGroup.lotName);
    setAlertMsg({ type: '', text: '' });

    try {
      await organizerService.saveLotMark({
        lotName: lotGroup.lotName,
        eventId: selectedEventId,
        eventName: selectedEvent?.name,
        mark: num,
      });

      // Update local LOT groups state
      setLotGroups((prev) => {
        const nextGroups = prev.map((g) => {
          if (g.lotName.toLowerCase() === lotGroup.lotName.toLowerCase()) {
            return {
              ...g,
              mark: num,
              members: g.members.map((m) => ({ ...m, mark: num })),
            };
          }
          return g;
        });

        // Recalculate ranks across lots with marks
        const withMarks = nextGroups
          .filter((g) => g.mark !== undefined && g.mark !== null)
          .sort((a, b) => b.mark - a.mark);

        let rank = 1;
        withMarks.forEach((g, idx) => {
          if (idx > 0 && g.mark !== withMarks[idx - 1].mark) {
            rank = idx + 1;
          }
          g.rank = rank;
        });

        return [...nextGroups];
      });

      // Also update participants list for the table view
      setParticipants((prev) =>
        prev.map((p) => {
          if (
            p.lotName &&
            p.lotName.trim().toLowerCase() === lotGroup.lotName.trim().toLowerCase() &&
            (p.eventId === selectedEventId || !p.eventId)
          ) {
            return { ...p, mark: num };
          }
          return p;
        })
      );

      const successText = `Mark (${num}) successfully awarded to all ${lotGroup.totalMembers || 0} members of ${lotGroup.lotName}!`;
      setAlertMsg({
        type: 'success',
        text: successText,
      });

      // Automatically advance to Next LOT if requested or if moving sequentially
      if (moveToNext || index !== undefined) {
        const nextIdx = index + 1;
        if (nextIdx < lotGroups.length) {
          setActiveLotIndex(nextIdx);
          const nextLot = lotGroups[nextIdx];
          if (nextLot && lotCardRefs.current[nextLot.lotName]) {
            lotCardRefs.current[nextLot.lotName].scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }
          setPopup({
            isOpen: true,
            type: 'success',
            title: 'Marks Awarded Successfully',
            message: successText,
            showCancel: false,
            confirmText: 'OK',
            onConfirm: null,
          });
        } else {
          const completedText = `Mark (${num}) saved for ${lotGroup.lotName}. All LOTs in ${selectedEvent?.name || 'competition'} have now been marked! You can review Results & Winners.`;
          setAlertMsg({
            type: 'success',
            text: completedText,
          });
          setPopup({
            isOpen: true,
            type: 'success',
            title: 'All LOTs Evaluated!',
            message: completedText,
            showCancel: false,
            confirmText: 'OK',
            onConfirm: null,
          });
        }
      } else {
        setPopup({
          isOpen: true,
          type: 'success',
          title: 'Marks Awarded Successfully',
          message: successText,
          showCancel: false,
          confirmText: 'OK',
          onConfirm: null,
        });
      }
    } catch (err) {
      console.error('Failed to save LOT mark:', err);
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Failed to save LOT mark. Only the assigned organizer in-charge can enter marks.';
      setAlertMsg({ type: 'error', text: errMsg });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Marks Entry Failed',
        message: errMsg,
        showCancel: false,
        confirmText: 'OK',
        onConfirm: null,
      });
    } finally {
      setSavingLotName(null);
    }
  };

  // Trigger confirmation dialog before saving LOT mark (Clicking close/cancel discards changes)
  const handleSaveLotMark = (lotGroup, index, moveToNext = false) => {
    const rawVal = lotMarkInputs[lotGroup.lotName];
    const trimmed = String(rawVal || '').trim();

    if (trimmed === '') {
      setAlertMsg({
        type: 'error',
        text: `Please enter a mark for ${lotGroup.lotName}.`,
      });
      return;
    }

    const num = Number(trimmed);
    if (isNaN(num) || num < 0 || num > 100) {
      setAlertMsg({
        type: 'error',
        text: 'Mark must be a valid number between 0 and 100.',
      });
      return;
    }

    setPopup({
      isOpen: true,
      type: 'warning',
      title: 'Confirm LOT Mark Award',
      message: `Are you sure you want to award a mark of ${num} to all ${lotGroup.totalMembers || 0} members of ${lotGroup.lotName}?`,
      showCancel: true,
      confirmText: moveToNext ? 'Yes, Save & Next' : 'Yes, Save Mark',
      cancelText: 'Cancel',
      onConfirm: async () => {
        setPopup((prev) => ({ ...prev, isOpen: false }));
        await executeSaveLotMark(lotGroup, index, moveToNext, num);
      },
    });
  };

  // Navigate to specific LOT
  const handleSelectLot = (index) => {
    setActiveLotIndex(index);
    const targetLot = lotGroups[index];
    if (targetLot && lotCardRefs.current[targetLot.lotName]) {
      lotCardRefs.current[targetLot.lotName].scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  };

  // Execute toggle attendance after confirmation
  const executeToggleAttendance = async (p, rowKey, newStatus) => {
    setUpdatingAttendanceKey(rowKey);
    setUpdatingAttendanceTarget(newStatus);
    setAlertMsg({ type: '', text: '' });

    try {
      const updatedDto = await organizerService.updateAttendance({
        studentRegistrationId: p.id,
        eventId: p.eventId || selectedEventId,
        eventName: p.eventName || selectedEvent?.name,
        attendanceStatus: newStatus,
      });

      const finalStatus = updatedDto.attendanceStatus || newStatus;

      // Update in lotGroups state
      setLotGroups((prev) =>
        prev.map((g) => {
          const hasMember = g.members?.some((m) => m.id === p.id);
          if (!hasMember) return g;

          const updatedMembers = g.members.map((m) =>
            m.id === p.id ? { ...m, attendanceStatus: finalStatus } : m
          );

          const presentCount = updatedMembers.filter(
            (m) => (m.attendanceStatus || '').toLowerCase() === 'present'
          ).length;
          const absentCount = updatedMembers.length - presentCount;

          return {
            ...g,
            presentCount,
            absentCount,
            members: updatedMembers,
          };
        })
      );

      // Update in participants state
      setParticipants((prev) =>
        prev.map((item) => {
          if (item.id === p.id) {
            return { ...item, attendanceStatus: finalStatus };
          }
          return item;
        })
      );

      setAlertMsg({
        type: 'success',
        text: `Attendance for ${p.studentName} marked as "${finalStatus}".`,
      });
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Attendance Updated',
        message: `Attendance for ${p.studentName} has been successfully updated to "${finalStatus}".`,
        showCancel: false,
        confirmText: 'OK',
        onConfirm: null,
      });
    } catch (err) {
      console.error('Failed to update attendance:', err);
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Failed to update attendance. Only the assigned organizer in-charge can update attendance.';
      setAlertMsg({ type: 'error', text: errMsg });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Attendance Update Failed',
        message: errMsg,
        showCancel: false,
        confirmText: 'OK',
        onConfirm: null,
      });
    } finally {
      setUpdatingAttendanceKey(null);
      setUpdatingAttendanceTarget(null);
    }
  };

  // Trigger confirmation dialog before updating attendance (Clicking close/cancel discards changes)
  const handleToggleAttendance = (p, rowKey, newStatus) => {
    if (p.attendanceStatus === newStatus) return;

    setPopup({
      isOpen: true,
      type: 'warning',
      title: 'Confirm Attendance Change',
      message: `Are you sure you want to mark ${p.studentName} as "${newStatus}"?`,
      showCancel: true,
      confirmText: `Yes, Mark ${newStatus}`,
      cancelText: 'Cancel',
      onConfirm: async () => {
        setPopup((prev) => ({ ...prev, isOpen: false }));
        await executeToggleAttendance(p, rowKey, newStatus);
      },
    });
  };

  // Fallback table mark editing (synchronizes to all LOT peers)
  const handleEnterMarkClick = (p, rowKey) => {
    const isPresent = (p.attendanceStatus || '').toLowerCase() === 'present';
    if (!isPresent) {
      setAlertMsg({
        type: 'error',
        text: `Cannot enter mark for ${p.studentName}. Student must be marked as "Present" first.`,
      });
      return;
    }
    setEditingKey(rowKey);
    setMarkInput(p.mark !== undefined && p.mark !== null ? String(p.mark) : '');
    setAlertMsg({ type: '', text: '' });
  };

  const handleCancelEdit = () => {
    setEditingKey(null);
    setMarkInput('');
  };

  // Execute student mark save after confirmation
  const executeSaveStudentMark = async (p, rowKey, num) => {
    setSavingKey(rowKey);
    setAlertMsg({ type: '', text: '' });

    try {
      // If student has a LOT, call saveLotMark so the same mark applies to ALL members of that LOT!
      if (p.lotName && p.lotName !== '-' && p.lotName.trim() !== '') {
        await organizerService.saveLotMark({
          lotName: p.lotName,
          eventId: p.eventId || selectedEventId,
          eventName: p.eventName || selectedEvent?.name,
          mark: num,
        });

        // Update all participants sharing this LOT
        setParticipants((prev) =>
          prev.map((item) => {
            if (
              item.lotName &&
              item.lotName.trim().toLowerCase() === p.lotName.trim().toLowerCase()
            ) {
              return { ...item, mark: num };
            }
            return item;
          })
        );
      } else {
        const updatedDto = await organizerService.saveMark({
          studentRegistrationId: p.id,
          eventId: p.eventId || selectedEventId,
          eventName: p.eventName || selectedEvent?.name,
          mark: num,
        });

        setParticipants((prev) =>
          prev.map((item) => (item.id === p.id ? { ...item, mark: updatedDto.mark ?? num } : item))
        );
      }

      // Reload LOT groups to sync
      if (selectedEventId) {
        loadLotGroups(selectedEventId, selectedEvent);
      }

      setEditingKey(null);
      setMarkInput('');
      const successText = `Mark (${num}) successfully applied to ${p.studentName}${
        p.lotName && p.lotName !== '-' ? ` and all members of ${p.lotName}` : ''
      }!`;
      setAlertMsg({
        type: 'success',
        text: successText,
      });
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Mark Updated Successfully',
        message: successText,
        showCancel: false,
        confirmText: 'OK',
        onConfirm: null,
      });
    } catch (err) {
      console.error('Failed to save mark:', err);
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Failed to save student mark. Only the assigned organizer in-charge can enter marks.';
      setAlertMsg({ type: 'error', text: errMsg });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Failed to Save Mark',
        message: errMsg,
        showCancel: false,
        confirmText: 'OK',
        onConfirm: null,
      });
    } finally {
      setSavingKey(null);
    }
  };

  // Trigger confirmation dialog before saving student mark (Clicking close/cancel discards changes)
  const handleSaveStudentMark = (p, rowKey) => {
    const trimmed = String(markInput).trim();
    if (trimmed === '') {
      setAlertMsg({ type: 'error', text: 'Please enter a valid mark.' });
      return;
    }
    const num = Number(trimmed);
    if (isNaN(num) || num < 0 || num > 100) {
      setAlertMsg({
        type: 'error',
        text: 'Mark must be a valid number between 0 and 100.',
      });
      return;
    }

    setPopup({
      isOpen: true,
      type: 'warning',
      title: 'Confirm Student Mark',
      message: `Are you sure you want to save mark ${num} for ${p.studentName}${
        p.lotName && p.lotName !== '-' ? ` (this will also update all members of ${p.lotName})` : ''
      }?`,
      showCancel: true,
      confirmText: 'Yes, Save Mark',
      cancelText: 'Cancel',
      onConfirm: async () => {
        setPopup((prev) => ({ ...prev, isOpen: false }));
        await executeSaveStudentMark(p, rowKey, num);
      },
    });
  };

  // Derive Results / Winners list from LOT marks
  const winnersList = React.useMemo(() => {
    return lotGroups
      .filter((g) => g.mark !== undefined && g.mark !== null)
      .sort((a, b) => (a.rank || 999) - (b.rank || 999));
  }, [lotGroups]);

  // Filtered participants for table view
  const displayedParticipants = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    let filtered = participants;

    // Filter by selected competition if not "ALL"
    if (selectedEventId && activeTab === 'all-participants') {
      filtered = filtered.filter(
        (p) =>
          p.eventId === selectedEventId ||
          (selectedEvent &&
            p.eventName &&
            p.eventName.toLowerCase().includes(selectedEvent.name.toLowerCase()))
      );
    }

    if (q) {
      filtered = filtered.filter(
        (p) =>
          (p.studentName || '').toLowerCase().includes(q) ||
          (p.collegeName || '').toLowerCase().includes(q) ||
          (p.lotName || '').toLowerCase().includes(q) ||
          (p.eventName || '').toLowerCase().includes(q) ||
          (p.attendanceStatus || '').toLowerCase().includes(q)
      );
    }

    const n = parseInt(topN, 10);
    if (!topN || isNaN(n) || n <= 0) return filtered;

    return [...filtered]
      .sort((a, b) => {
        const aHas = a.mark !== undefined && a.mark !== null;
        const bHas = b.mark !== undefined && b.mark !== null;
        if (aHas && bHas) return b.mark - a.mark;
        if (aHas) return -1;
        if (bHas) return 1;
        return 0;
      })
      .slice(0, n);
  }, [participants, search, topN, selectedEventId, selectedEvent, activeTab]);

  const handleExportExcel = () => {
    try {
      if (displayedParticipants.length === 0) {
        setAlertMsg({ type: 'error', text: 'No participant data to export.' });
        return;
      }
      participantService.exportToExcel(
        displayedParticipants,
        `Organizer_${selectedEvent ? selectedEvent.name.replace(/\s+/g, '_') : 'Participants'}.xlsx`
      );
      setAlertMsg({
        type: 'success',
        text: 'Participants exported successfully to Excel.',
      });
    } catch (err) {
      console.error('Excel export failed', err);
      setAlertMsg({ type: 'error', text: 'Failed to export participant records.' });
    }
  };

  // Statistics for selected competition
  const totalLots = lotGroups.length;
  const markedLots = lotGroups.filter((g) => g.mark !== null && g.mark !== undefined).length;
  const totalMembersInCompetition = lotGroups.reduce((acc, g) => acc + (g.totalMembers || 0), 0);
  const totalPresentInCompetition = lotGroups.reduce((acc, g) => acc + (g.presentCount || 0), 0);

  return (
    <div className="admin-page-container">
      {/* Page Header */}
      <div className="page-header-row-between">
        <div>
          <div
            className="page-header-badge"
            style={{
              background: 'rgba(99, 102, 241, 0.15)',
              borderColor: 'rgba(99, 102, 241, 0.3)',
              color: '#818cf8',
            }}
          >
            <FiLayers />
            <span>Team-Based Evaluation</span>
          </div>
          <h1 className="page-main-title">LOT Marking & Participants</h1>
          <p className="page-main-subtitle">
            Award marks in LOT ORDER for each competition. One mark applies to all members of that LOT.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => navigate('/organizer/attendance')}
            className="admin-primary-btn btn-sm-auto"
            title="Open QR Scanner Camera"
            style={{
              background: 'linear-gradient(135deg, #10b981, #06b6d4)',
              border: 'none',
              color: '#ffffff',
              padding: '8px 16px',
              borderRadius: '10px',
              fontWeight: 600,
              fontSize: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
            }}
          >
            <FiCamera size={16} />
            <span>QR Scanner</span>
          </button>
          <button
            type="button"
            onClick={handleExportExcel}
            className="admin-secondary-btn btn-sm-auto"
            title="Export participants to Excel"
            disabled={loading || displayedParticipants.length === 0}
          >
            <FiDownload />
            <span>Export Excel</span>
          </button>
          <button
            type="button"
            onClick={() => {
              loadData();
              if (selectedEventId) loadLotGroups(selectedEventId, selectedEvent);
            }}
            className="refresh-stats-btn"
            title="Refresh records"
            disabled={loading || loadingLots}
          >
            <FiRefreshCw className={loading || loadingLots ? 'spin-icon' : ''} />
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

      {/* Competition Selector Bar */}
      <div className="competition-selector-bar">
        <div className="competition-select-group">
          <label style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>
            Select Competition:
          </label>
          <select
            value={selectedEventId || ''}
            onChange={handleCompetitionChange}
            className="competition-dropdown"
          >
            {assignedEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.name} ({ev.category || 'Event'})
              </option>
            ))}
          </select>
        </div>

        {selectedEvent && (
          <div className="competition-stat-pills">
            <span className="competition-stat-pill" title="Total LOTs in this competition">
              <FiLayers style={{ color: '#818cf8' }} />
              <span>{totalLots} LOTs</span>
            </span>
            <span className="competition-stat-pill" title="Marked LOTs vs Total LOTs">
              <FiCheckSquare style={{ color: '#34d399' }} />
              <span>
                {markedLots} / {totalLots} Marked
              </span>
            </span>
            <span className="competition-stat-pill" title="Present students in this competition">
              <FiUsers style={{ color: '#38bdf8' }} />
              <span>
                {totalPresentInCompetition} / {totalMembersInCompetition} Present
              </span>
            </span>
          </div>
        )}
      </div>

      {/* View Mode Navigation Tabs */}
      <div className="lot-nav-tabs">
        <button
          type="button"
          className={`lot-tab-btn ${activeTab === 'lot-marking' ? 'active' : ''}`}
          onClick={() => setActiveTab('lot-marking')}
        >
          <FiLayers size={16} />
          <span>Team / LOT Marking ({lotGroups.length} LOTs)</span>
        </button>

        <button
          type="button"
          className={`lot-tab-btn ${activeTab === 'results' ? 'active' : ''}`}
          onClick={() => setActiveTab('results')}
        >
          <FiAward size={16} />
          <span>Results & Winners ({winnersList.length} Ranked)</span>
        </button>

        <button
          type="button"
          className={`lot-tab-btn ${activeTab === 'all-participants' ? 'active' : ''}`}
          onClick={() => setActiveTab('all-participants')}
        >
          <FiUsers size={16} />
          <span>All Participants Roster</span>
        </button>
      </div>

      {/* ── TAB 1: TEAM / LOT MARKING IN LOT ORDER ── */}
      {activeTab === 'lot-marking' && (
        <div>
          {loadingLots ? (
            <div
              style={{
                textAlign: 'center',
                padding: '4rem',
                color: '#64748B',
                background: '#FFFFFF',
                borderRadius: '18px',
                border: '1px solid #E2E8F0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              }}
            >
              <FiLoader className="spin-icon" size={32} style={{ marginBottom: '1rem', color: 'var(--primary-blue, #1B54B5)' }} />
              <h3 style={{ color: '#0F172A' }}>Loading LOTs in sequence...</h3>
            </div>
          ) : lotGroups.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '3rem',
                color: '#64748B',
                background: '#FFFFFF',
                borderRadius: '18px',
                border: '1px solid #E2E8F0',
                boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              }}
            >
              <FiLayers size={40} style={{ color: '#1B54B5', marginBottom: '1rem' }} />
              <h3 style={{ color: '#0F172A' }}>No LOTs assigned yet for {selectedEvent?.name || 'this competition'}.</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginTop: '6px' }}>
                Please ensure student registrations for this competition have assigned LOTs.
              </p>
            </div>
          ) : (
            <div>
              {/* Horizontal LOT Stepper Strip */}
              <div className="lot-sequence-strip">
                {lotGroups.map((g, idx) => {
                  const isMarked = g.mark !== undefined && g.mark !== null;
                  const isActive = idx === activeLotIndex;
                  return (
                    <div
                      key={g.lotName}
                      className={`lot-sequence-step ${isActive ? 'active' : ''} ${
                        isMarked ? 'completed' : ''
                      }`}
                      onClick={() => handleSelectLot(idx)}
                      title={`Click to jump to ${g.lotName}`}
                    >
                      <strong style={{ color: isActive ? '#ffffff' : '#0F172A' }}>
                        {g.lotName}
                      </strong>
                      {isMarked ? (
                        <span className="lot-step-mark-badge">
                          Mark: {g.mark}
                          {g.rank ? ` (#${g.rank})` : ''}
                        </span>
                      ) : (
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: '#64748B',
                            background: '#F1F5F9',
                            border: '1px solid #E2E8F0',
                            padding: '2px 6px',
                            borderRadius: '6px',
                          }}
                        >
                          Unmarked
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Active Lot Focus Navigator Bar */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  background: '#FFFFFF',
                  border: '1px solid #E2E8F0',
                  borderRadius: '14px',
                  padding: '12px 18px',
                  marginBottom: '1.5rem',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.04)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '0.85rem', color: '#64748B', fontWeight: 600 }}>
                    Currently Evaluating:
                  </span>
                  <span
                    style={{
                      background: 'rgba(27, 84, 181, 0.1)',
                      color: 'var(--primary-blue, #1B54B5)',
                      fontWeight: 800,
                      padding: '4px 10px',
                      borderRadius: '8px',
                      border: '1px solid rgba(27, 84, 181, 0.25)',
                    }}
                  >
                    LOT {activeLotIndex + 1} of {lotGroups.length} (
                    {lotGroups[activeLotIndex]?.lotName})
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="button"
                    disabled={activeLotIndex === 0}
                    onClick={() => handleSelectLot(activeLotIndex - 1)}
                    className="next-lot-btn"
                    style={{ padding: '6px 14px', fontSize: '0.82rem', background: '#FFFFFF', border: '1px solid #CBD5E1', color: '#475569' }}
                  >
                    <FiArrowLeft /> Previous LOT
                  </button>
                  <button
                    type="button"
                    disabled={activeLotIndex >= lotGroups.length - 1}
                    onClick={() => handleSelectLot(activeLotIndex + 1)}
                    className="next-lot-btn"
                    style={{
                      padding: '6px 14px',
                      fontSize: '0.82rem',
                      background: 'var(--primary-blue, #1B54B5)',
                      borderColor: 'var(--primary-blue, #1B54B5)',
                      color: '#FFFFFF',
                    }}
                  >
                    Next LOT <FiArrowRight />
                  </button>
                </div>
              </div>

              {/* LOT Cards in Strict LOT ORDER */}
              <div className="lot-card-container">
                {lotGroups.map((group, index) => {
                  const isActive = index === activeLotIndex;
                  const isSaving = savingLotName === group.lotName;
                  const isMarked = group.mark !== undefined && group.mark !== null;
                  const hasNext = index < lotGroups.length - 1;

                  return (
                    <div
                      key={group.lotName}
                      ref={(el) => (lotCardRefs.current[group.lotName] = el)}
                      className={`lot-card ${isActive ? 'active-lot-card' : ''}`}
                    >
                      {/* LOT Card Header */}
                      <div className="lot-card-header">
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div className="lot-badge-large">
                              <FiLayers size={18} />
                              <span>{group.lotName}</span>
                            </div>

                            {isMarked && (
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  background: 'rgba(16, 185, 129, 0.12)',
                                  border: '1px solid rgba(16, 185, 129, 0.3)',
                                  color: '#059669',
                                  padding: '5px 12px',
                                  borderRadius: '10px',
                                  fontWeight: 800,
                                  fontSize: '0.95rem',
                                }}
                              >
                                <FiCheckCircle size={15} />
                                <span>Mark: {group.mark}</span>
                                {group.rank && (
                                  <span
                                    style={{
                                      marginLeft: '6px',
                                      padding: '2px 8px',
                                      borderRadius: '6px',
                                      background:
                                        group.rank === 1
                                          ? '#FEF3C7'
                                          : '#F1F5F9',
                                      color: group.rank === 1 ? '#B45309' : '#334155',
                                      fontWeight: 800,
                                    }}
                                  >
                                    Rank #{group.rank}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          <div
                            style={{
                              marginTop: '8px',
                              fontSize: '0.85rem',
                              color: '#64748B',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '12px',
                              flexWrap: 'wrap',
                            }}
                          >
                            {group.collegeName && (
                              <span>
                                <FiBookOpen className="inline-icon" /> {group.collegeName}
                              </span>
                            )}
                            {group.collegeRegistrationId && (
                              <span style={{ color: '#475569' }}>
                                Ref: <strong>{group.collegeRegistrationId}</strong>
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Attendance Summary Badges */}
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <span
                            style={{
                              background: '#F8FAFC',
                              border: '1px solid #E2E8F0',
                              color: '#475569',
                              padding: '5px 10px',
                              borderRadius: '8px',
                              fontSize: '0.8rem',
                              fontWeight: 600,
                            }}
                          >
                            {group.totalMembers} Members
                          </span>
                          <span
                            style={{
                              background: 'rgba(16, 185, 129, 0.12)',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              color: '#059669',
                              padding: '5px 10px',
                              borderRadius: '8px',
                              fontSize: '0.8rem',
                              fontWeight: 700,
                            }}
                          >
                            ✓ {group.presentCount || 0} Present
                          </span>
                          {group.absentCount > 0 && (
                            <span
                              style={{
                                background: '#FEF2F2',
                                border: '1px solid #FECACA',
                                color: '#DC2626',
                                padding: '5px 10px',
                                borderRadius: '8px',
                                fontSize: '0.8rem',
                                fontWeight: 700,
                              }}
                            >
                              ✗ {group.absentCount} Absent
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Members List with Attendance Status */}
                      <div style={{ marginBottom: '1rem' }}>
                        <div
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: '#64748B',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            marginBottom: '8px',
                          }}
                        >
                          Team Members & Attendance Status:
                        </div>

                        <div className="lot-members-grid">
                          {group.members?.map((member) => {
                            const isPresent =
                              (member.attendanceStatus || '').toLowerCase() === 'present';
                            const memberKey = `${member.id}_${group.lotName}`;
                            const isUpdating = updatingAttendanceKey === memberKey;

                            return (
                              <div key={member.id} className="lot-member-card">
                                <div className="lot-member-info">
                                  <span className="lot-member-name">
                                    {member.studentName}
                                  </span>
                                  <span className="lot-member-sub">
                                    Roll: {member.rollNumber || 'N/A'} • {member.department || 'General'} (Yr {member.year || '1'})
                                  </span>
                                </div>

                                <div
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                >
                                  <button
                                    type="button"
                                    disabled={isUpdating || isPresent}
                                    onClick={() =>
                                      handleToggleAttendance(member, memberKey, 'Present')
                                    }
                                    title={
                                      isPresent
                                        ? 'Present'
                                        : 'Click to mark Present'
                                    }
                                    style={{
                                      padding: '4px 8px',
                                      borderRadius: '8px',
                                      border: isPresent
                                        ? '1px solid #10B981'
                                        : '1px solid #E2E8F0',
                                      cursor:
                                        isUpdating || isPresent ? 'default' : 'pointer',
                                      fontSize: '0.74rem',
                                      fontWeight: 600,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      background: isPresent
                                        ? '#ECFDF5'
                                        : '#F8FAFC',
                                      color: isPresent ? '#047857' : '#64748B',
                                    }}
                                  >
                                    <FiCheckCircle size={12} />
                                    <span>Present</span>
                                  </button>

                                  <button
                                    type="button"
                                    disabled={isUpdating || !isPresent}
                                    onClick={() =>
                                      handleToggleAttendance(member, memberKey, 'Absent')
                                    }
                                    title={
                                      !isPresent
                                        ? 'Absent'
                                        : 'Click to mark Absent'
                                    }
                                    style={{
                                      padding: '4px 8px',
                                      borderRadius: '8px',
                                      border: !isPresent
                                        ? '1px solid #EF4444'
                                        : '1px solid #E2E8F0',
                                      cursor:
                                        isUpdating || !isPresent ? 'default' : 'pointer',
                                      fontSize: '0.74rem',
                                      fontWeight: 600,
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '4px',
                                      background: !isPresent
                                        ? '#FEF2F2'
                                        : '#F8FAFC',
                                      color: !isPresent ? '#B91C1C' : '#64748B',
                                    }}
                                  >
                                    <FiXCircle size={12} />
                                    <span>Absent</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Dedicated ONE Mark for this LOT Action Box */}
                      <div className="lot-mark-action-box">
                        <div>
                          <div
                            style={{
                              fontSize: '0.92rem',
                              fontWeight: 800,
                              color: 'var(--text-primary, #0F172A)',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                          >
                            <span>Enter Common Mark for {group.lotName}:</span>
                          </div>
                          <p
                            style={{
                              fontSize: '0.78rem',
                              color: '#64748B',
                              margin: '2px 0 0 0',
                            }}
                          >
                            This single mark automatically applies to all {group.totalMembers} members of this LOT.
                          </p>
                        </div>

                        <div className="lot-mark-input-group">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="any"
                            placeholder="0-100"
                            value={lotMarkInputs[group.lotName] ?? ''}
                            onChange={(e) =>
                              setLotMarkInputs({
                                ...lotMarkInputs,
                                [group.lotName]: e.target.value,
                              })
                            }
                            onFocus={() => setActiveLotIndex(index)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveLotMark(group, index, true);
                            }}
                            className="lot-mark-input"
                            disabled={isSaving}
                          />

                          <button
                            type="button"
                            onClick={() => handleSaveLotMark(group, index, false)}
                            disabled={isSaving}
                            className="save-lot-mark-btn"
                            title={`Save common mark for ${group.lotName}`}
                          >
                            {isSaving ? (
                              <>
                                <FiLoader className="spin-icon" size={15} />
                                <span>Saving...</span>
                              </>
                            ) : (
                              <>
                                <FiCheck size={15} />
                                <span>{isMarked ? 'Update Mark' : 'Save Mark'}</span>
                              </>
                            )}
                          </button>

                          {hasNext && (
                            <button
                              type="button"
                              onClick={() => handleSaveLotMark(group, index, true)}
                              disabled={isSaving}
                              className="next-lot-btn"
                              title={`Save and proceed to LOT ${index + 2}`}
                              style={{
                                background: 'linear-gradient(135deg, #1B54B5, #547EEB)',
                                borderColor: '#1B54B5',
                                color: '#FFFFFF',
                              }}
                            >
                              <span>Save & Next LOT</span>
                              <FiArrowRight size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 2: COMPETITION WINNERS & RESULTS ── */}
      {activeTab === 'results' && (
        <div className="winners-board-container">
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '16px',
              padding: '1.25rem',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '1rem',
              boxShadow: '0 4px 12px rgba(27, 84, 181, 0.05)',
            }}
          >
            <div>
              <h2
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  color: 'var(--text-primary, #0F172A)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                }}
              >
                <FiAward style={{ color: 'var(--primary-blue, #1B54B5)' }} />
                <span>{selectedEvent?.name || 'Competition'} — Official Results</span>
              </h2>
              <p style={{ fontSize: '0.85rem', color: '#64748B', margin: '4px 0 0 0' }}>
                Winner rankings are calculated using the LOT mark. All members of the winning LOT share the award.
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button
                type="button"
                onClick={handleExportExcel}
                className="admin-secondary-btn btn-sm-auto"
              >
                <FiDownload />
                <span>Export Results</span>
              </button>
            </div>
          </div>

          {winnersList.length === 0 ? (
            <div
              style={{
                textAlign: 'center',
                padding: '4rem',
                color: '#64748B',
                background: '#FFFFFF',
                borderRadius: '18px',
                border: '1px solid #E2E8F0',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.03)',
              }}
            >
              <FiAward size={48} style={{ color: 'var(--primary-blue, #1B54B5)', marginBottom: '1rem', opacity: 0.6 }} />
              <h3 style={{ color: 'var(--text-primary, #0F172A)' }}>No marks awarded yet for this competition.</h3>
              <p style={{ fontSize: '0.9rem', color: '#64748B', marginTop: '6px' }}>
                Switch to the <strong>Team / LOT Marking</strong> tab to award marks to each LOT in order.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('lot-marking')}
                className="admin-primary-btn btn-sm-auto"
                style={{ marginTop: '1.25rem' }}
              >
                <span>Go to LOT Marking →</span>
              </button>
            </div>
          ) : (
            <div>
              {/* Podium View for Top 3 LOTs */}
              <div className="podium-grid">
                {/* 1st Place - Gold */}
                {winnersList[0] && (
                  <div className="podium-card podium-gold">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="rank-badge-pill">🥇 1st Place (Winner)</span>
                      <span style={{ fontSize: '0.8rem', color: '#fef08a' }}>
                        {winnersList[0].totalMembers} Members
                      </span>
                    </div>
                    <div className="podium-mark-display">{winnersList[0].mark} Marks</div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#ffffff', margin: '4px 0' }}>
                      {winnersList[0].lotName}
                    </h3>
                    <div style={{ fontSize: '0.85rem', color: '#fef08a', opacity: 0.9 }}>
                      {winnersList[0].collegeName || 'Inter-College Delegation'}
                    </div>
                    <div style={{ marginTop: '12px', borderTop: '1px solid rgba(234, 179, 8, 0.3)', paddingTop: '8px' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fde047', marginBottom: '4px' }}>
                        Winning Team Members:
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#fef9c3', lineHeight: 1.4 }}>
                        {winnersList[0].members?.map((m) => m.studentName).join(', ')}
                      </div>
                    </div>
                  </div>
                )}

                {/* 2nd Place - Silver */}
                {winnersList[1] && (
                  <div className="podium-card podium-silver">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="rank-badge-pill">🥈 2nd Place (Runner-up)</span>
                      <span style={{ fontSize: '0.8rem', color: '#cbd5e1' }}>
                        {winnersList[1].totalMembers} Members
                      </span>
                    </div>
                    <div className="podium-mark-display">{winnersList[1].mark} Marks</div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#ffffff', margin: '4px 0' }}>
                      {winnersList[1].lotName}
                    </h3>
                    <div style={{ fontSize: '0.85rem', color: '#cbd5e1', opacity: 0.9 }}>
                      {winnersList[1].collegeName || 'Inter-College Delegation'}
                    </div>
                    <div style={{ marginTop: '12px', borderTop: '1px solid rgba(148, 163, 184, 0.3)', paddingTop: '8px' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '4px' }}>
                        Team Members:
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#f1f5f9', lineHeight: 1.4 }}>
                        {winnersList[1].members?.map((m) => m.studentName).join(', ')}
                      </div>
                    </div>
                  </div>
                )}

                {/* 3rd Place - Bronze */}
                {winnersList[2] && (
                  <div className="podium-card podium-bronze">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="rank-badge-pill">🥉 3rd Place</span>
                      <span style={{ fontSize: '0.8rem', color: '#fed7aa' }}>
                        {winnersList[2].totalMembers} Members
                      </span>
                    </div>
                    <div className="podium-mark-display">{winnersList[2].mark} Marks</div>
                    <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#ffffff', margin: '4px 0' }}>
                      {winnersList[2].lotName}
                    </h3>
                    <div style={{ fontSize: '0.85rem', color: '#fed7aa', opacity: 0.9 }}>
                      {winnersList[2].collegeName || 'Inter-College Delegation'}
                    </div>
                    <div style={{ marginTop: '12px', borderTop: '1px solid rgba(249, 115, 22, 0.3)', paddingTop: '8px' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#fdba74', marginBottom: '4px' }}>
                        Team Members:
                      </div>
                      <div style={{ fontSize: '0.82rem', color: '#ffedd5', lineHeight: 1.4 }}>
                        {winnersList[2].members?.map((m) => m.studentName).join(', ')}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Full Leaderboard Table */}
              <div className="table-card-container">
                <div className="table-wrapper">
                  <table className="admin-data-table">
                    <thead>
                      <tr>
                        <th style={{ width: '80px' }}>Rank</th>
                        <th>LOT Name</th>
                        <th>College Name</th>
                        <th>Total Members</th>
                        <th>Present / Absent</th>
                        <th style={{ minWidth: '110px' }}>LOT Mark</th>
                        <th>Team Members</th>
                      </tr>
                    </thead>
                    <tbody>
                      {winnersList.map((g) => (
                        <tr key={g.lotName}>
                          <td>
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
                                    : '#F8FAFC',
                                color:
                                  g.rank === 1
                                    ? '#78350F'
                                    : g.rank === 2
                                    ? '#334155'
                                    : g.rank === 3
                                    ? '#7C2D12'
                                    : '#475569',
                                border:
                                  g.rank === 1
                                    ? '1px solid #FDE68A'
                                    : g.rank === 2
                                    ? '1px solid #CBD5E1'
                                    : g.rank === 3
                                    ? '1px solid #FDBA74'
                                    : '1px solid #E2E8F0',
                                fontWeight: 800,
                              }}
                            >
                              {g.rank === 1 ? '🥇 1st' : g.rank === 2 ? '🥈 2nd' : g.rank === 3 ? '🥉 3rd' : `#${g.rank}`}
                            </span>
                          </td>
                          <td>
                            <strong style={{ color: 'var(--text-primary, #0F172A)', fontSize: '0.95rem' }}>
                              {g.lotName}
                            </strong>
                          </td>
                          <td>
                            <div className="college-cell" title={g.collegeName}>
                              <FiBookOpen className="inline-icon" /> {g.collegeName || 'N/A'}
                            </div>
                          </td>
                          <td>
                            <span style={{ fontWeight: 600, color: '#334155' }}>{g.totalMembers} students</span>
                          </td>
                          <td>
                            <span style={{ color: '#047857', fontWeight: 700 }}>{g.presentCount || 0} P</span>
                            {' / '}
                            <span style={{ color: '#B91C1C', fontWeight: 700 }}>{g.absentCount || 0} A</span>
                          </td>
                          <td>
                            <span
                              className="mark-badge"
                              style={{
                                fontWeight: 800,
                                fontSize: '1rem',
                                color: g.mark >= 75 ? '#047857' : '#B45309',
                                background: g.mark >= 75 ? '#ECFDF5' : '#FEF3C7',
                                border: g.mark >= 75 ? '1px solid #A7F3D0' : '1px solid #FDE68A',
                                padding: '4px 10px',
                                borderRadius: '8px',
                              }}
                            >
                              {g.mark}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.82rem', color: '#334155', maxWidth: '320px', fontWeight: 500 }}>
                              {g.members?.map((m) => m.studentName).join(', ')}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB 3: ALL PARTICIPANTS ROSTER (TABLE VIEW) ── */}
      {activeTab === 'all-participants' && (
        <div>
          {/* Top Filter and Search Controls */}
          <div className="filter-search-card">
            <div className="search-form-flex" style={{ flex: 1 }}>
              <div className="search-input-wrapper flex-1">
                <FiSearch className="search-icon" />
                <input
                  type="text"
                  placeholder="Search participants by name, roll, college, or LOT..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="filter-search-input"
                />
              </div>
            </div>

            {/* Top-N filter */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: '#FEF3C7',
                border: '1px solid #FDE68A',
                borderRadius: '10px',
                padding: '6px 12px',
                whiteSpace: 'nowrap',
              }}
            >
              <span style={{ fontSize: '0.82rem', color: '#78350F', fontWeight: 700 }}>🏆 Top</span>
              <input
                type="number"
                min="1"
                placeholder="N"
                value={topN}
                onChange={(e) => setTopN(e.target.value)}
                style={{
                  width: '52px',
                  padding: '4px 6px',
                  borderRadius: '6px',
                  border: '1.5px solid #F59E0B',
                  background: '#FFFFFF',
                  color: '#78350F',
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  textAlign: 'center',
                  outline: 'none',
                }}
              />
              <span style={{ fontSize: '0.82rem', color: '#78350F', fontWeight: 700 }}>students</span>
              {topN && (
                <button
                  type="button"
                  onClick={() => setTopN('')}
                  title="Clear top-N filter"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#78350F',
                    cursor: 'pointer',
                    padding: '0 2px',
                    fontSize: '0.9rem',
                    lineHeight: 1,
                  }}
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Participant Table */}
          <div className="table-card-container">
            <div className="table-wrapper">
              <table className="admin-data-table">
                <thead>
                  <tr>
                    <th style={{ width: '60px' }}>S.No</th>
                    <th>Student Name</th>
                    <th>College Name</th>
                    <th>Lot Name</th>
                    <th style={{ minWidth: '180px' }}>Attendance Status</th>
                    <th>Event Name</th>
                    <th style={{ minWidth: '160px' }}>LOT Mark</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan="7" className="empty-table-cell">
                        <FiLoader className="spin-icon" /> Loading participants...
                      </td>
                    </tr>
                  ) : displayedParticipants.length > 0 ? (
                    displayedParticipants.map((p, idx) => {
                      const isTopN = topN && parseInt(topN, 10) > 0;
                      const rowKey = `${p.id}_${p.eventId || p.eventName || idx}`;
                      const isPresent = (p.attendanceStatus || '').toLowerCase() === 'present';
                      const isUpdatingAttendance = updatingAttendanceKey === rowKey;
                      const isEditing = editingKey === rowKey;
                      const isSaving = savingKey === rowKey;

                      return (
                        <tr key={rowKey}>
                          {/* 1. S.No / Rank */}
                          <td>
                            {isTopN ? (
                              <span
                                className="sno-badge"
                                style={{
                                  background:
                                    idx === 0
                                      ? '#FEF3C7'
                                      : idx === 1
                                      ? '#F1F5F9'
                                      : idx === 2
                                      ? '#FFEDD5'
                                      : '#F8FAFC',
                                  color:
                                    idx === 0
                                      ? '#78350F'
                                      : idx === 1
                                      ? '#334155'
                                      : idx === 2
                                      ? '#7C2D12'
                                      : '#475569',
                                  border:
                                    idx === 0
                                      ? '1px solid #FDE68A'
                                      : idx === 1
                                      ? '1px solid #CBD5E1'
                                      : idx === 2
                                      ? '1px solid #FDBA74'
                                      : '1px solid #E2E8F0',
                                  fontWeight: idx < 3 ? 800 : undefined,
                                }}
                              >
                                {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                              </span>
                            ) : (
                              <span className="sno-badge">{idx + 1}</span>
                            )}
                          </td>

                          {/* 2. Student Name */}
                          <td>
                            <div className="staff-cell-name">
                              <div className="staff-cell-avatar">
                                {p.studentName?.charAt(0) || 'S'}
                              </div>
                              <div>
                                <strong>{p.studentName}</strong>
                                <div style={{ fontSize: '0.78rem', color: '#475569', fontWeight: 500 }}>
                                  Roll: {p.rollNumber || 'N/A'}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* 3. College Name */}
                          <td>
                            <div className="college-cell" title={p.collegeName}>
                              <FiBookOpen className="inline-icon" /> {p.collegeName}
                            </div>
                          </td>

                          {/* 4. Lot Name */}
                          <td>
                            <span className="team-pill" style={{ fontWeight: 700, color: '#1B54B5', background: '#E8EEFB', border: '1px solid #C3D4F7' }}>
                              {p.lotName || 'N/A'}
                            </span>
                          </td>

                          {/* 5. Attendance Status */}
                          <td style={{ verticalAlign: 'middle' }}>
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                background: '#F8FAFC',
                                border: '1px solid #CBD5E1',
                                borderRadius: '20px',
                                padding: '3px',
                                gap: '3px',
                              }}
                            >
                              <button
                                type="button"
                                disabled={isUpdatingAttendance || isPresent}
                                onClick={() => handleToggleAttendance(p, rowKey, 'Present')}
                                title={isPresent ? 'Currently marked Present' : 'Click to mark Present'}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '16px',
                                  border: isPresent ? '1px solid #10B981' : '1px solid transparent',
                                  cursor: isUpdatingAttendance || isPresent ? 'default' : 'pointer',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  background: isPresent ? '#ECFDF5' : 'transparent',
                                  color: isPresent ? '#047857' : '#64748B',
                                  transition: 'all 0.15s ease',
                                }}
                              >
                                {isUpdatingAttendance && updatingAttendanceTarget === 'Present' ? (
                                  <FiLoader className="spin-icon" size={11} />
                                ) : (
                                  <FiCheckCircle size={11} />
                                )}
                                <span>Present</span>
                              </button>

                              <button
                                type="button"
                                disabled={isUpdatingAttendance || !isPresent}
                                onClick={() => handleToggleAttendance(p, rowKey, 'Absent')}
                                title={!isPresent ? 'Currently marked Absent' : 'Click to mark Absent'}
                                style={{
                                  padding: '4px 10px',
                                  borderRadius: '16px',
                                  border: !isPresent ? '1px solid #EF4444' : '1px solid transparent',
                                  cursor: isUpdatingAttendance || !isPresent ? 'default' : 'pointer',
                                  fontSize: '0.78rem',
                                  fontWeight: 600,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  background: !isPresent ? '#FEF2F2' : 'transparent',
                                  color: !isPresent ? '#B91C1C' : '#64748B',
                                  transition: 'all 0.15s ease',
                                }}
                              >
                                {isUpdatingAttendance && updatingAttendanceTarget === 'Absent' ? (
                                  <FiLoader className="spin-icon" size={11} />
                                ) : (
                                  <FiXCircle size={11} />
                                )}
                                <span>Absent</span>
                              </button>
                            </div>
                          </td>

                          {/* 6. Event Name */}
                          <td>
                            <strong className="event-name-highlight">{p.eventName}</strong>
                          </td>

                          {/* 7. Mark */}
                          <td style={{ verticalAlign: 'middle' }}>
                            {isEditing ? (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <input
                                  type="number"
                                  min="0"
                                  max="100"
                                  step="any"
                                  value={markInput}
                                  onChange={(e) => setMarkInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') handleSaveStudentMark(p, rowKey);
                                    if (e.key === 'Escape') handleCancelEdit();
                                  }}
                                  autoFocus
                                  placeholder="0-100"
                                  disabled={isSaving}
                                  style={{
                                    width: '64px',
                                    padding: '4px 6px',
                                    borderRadius: '4px',
                                    border: '1.5px solid #1B54B5',
                                    background: '#FFFFFF',
                                    color: '#0F172A',
                                    fontSize: '0.85rem',
                                    fontWeight: 700,
                                    textAlign: 'center',
                                    outline: 'none',
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveStudentMark(p, rowKey)}
                                  disabled={isSaving}
                                  title="Save mark for LOT"
                                  style={{
                                    background: '#10b981',
                                    border: 'none',
                                    borderRadius: '4px',
                                    color: '#fff',
                                    padding: '5px 7px',
                                    cursor: isSaving ? 'not-allowed' : 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  {isSaving ? <FiLoader className="spin-icon" size={13} /> : <FiCheck size={13} />}
                                </button>
                                <button
                                  type="button"
                                  onClick={handleCancelEdit}
                                  disabled={isSaving}
                                  title="Cancel"
                                  style={{
                                    background: '#334155',
                                    border: 'none',
                                    borderRadius: '4px',
                                    color: '#94a3b8',
                                    padding: '5px 7px',
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                  }}
                                >
                                  <FiX size={13} />
                                </button>
                              </div>
                            ) : p.mark !== undefined && p.mark !== null ? (
                              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                <span
                                  className="mark-badge"
                                  style={{
                                    fontWeight: 800,
                                    fontSize: '0.9rem',
                                    color: p.mark >= 75 ? '#047857' : '#B45309',
                                    background: p.mark >= 75 ? '#ECFDF5' : '#FEF3C7',
                                    border: p.mark >= 75 ? '1px solid #A7F3D0' : '1px solid #FDE68A',
                                    padding: '3px 8px',
                                    borderRadius: '6px',
                                  }}
                                >
                                  {p.mark}
                                </span>
                                <button
                                  type="button"
                                  title="Edit Mark for this LOT"
                                  onClick={() => handleEnterMarkClick(p, rowKey)}
                                  style={{
                                    background: 'transparent',
                                    border: 'none',
                                    color: '#64748B',
                                    cursor: 'pointer',
                                    padding: '2px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                  }}
                                >
                                  <FiEdit2 size={12} />
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleEnterMarkClick(p, rowKey)}
                                title="Enter mark for this LOT"
                                style={{
                                  padding: '5px 10px',
                                  fontSize: '0.78rem',
                                  borderRadius: '6px',
                                  background: '#E8EEFB',
                                  border: '1px solid #1B54B5',
                                  color: '#1B54B5',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                <FiEdit3 size={13} />
                                <span>Enter LOT Mark</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="7" className="empty-table-cell">
                        {topN && parseInt(topN, 10) > 0
                          ? 'No participants with marks found for the top-students filter.'
                          : 'No participants found matching your criteria.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Action Popup Modal */}
      <ActionPopup
        isOpen={popup.isOpen}
        type={popup.type}
        title={popup.title}
        message={popup.message}
        showCancel={popup.showCancel}
        confirmText={popup.confirmText || 'OK'}
        cancelText={popup.cancelText || 'Cancel'}
        onConfirm={popup.onConfirm}
        onClose={() => setPopup((prev) => ({ ...prev, isOpen: false }))}
      />
    </div>
  );
};

export default ViewParticipants;
