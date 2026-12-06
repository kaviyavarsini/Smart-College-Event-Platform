import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  FiCheckCircle,
  FiCalendar,
  FiClock,
  FiMapPin,
  FiUsers,
  FiUser,
  FiMail,
  FiPhone,
  FiAward,
  FiPrinter,
  FiCopy,
  FiCheck,
  FiDownload,
  FiRefreshCw,
  FiArrowRight,
  FiSearch,
  FiAlertCircle,
  FiCreditCard,
  FiShield,
  FiFileText,
  FiPlus,
  FiExternalLink,
  FiEdit2,
  FiX,
  FiTag,
} from 'react-icons/fi';
import userService from '../services/userService';
import attendanceService from '../services/attendanceService';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const RATE_PER_STUDENT = 200;

// Official Default Event Schedule, Timing & Location Details for TECHNOVA 2K26
export const DEFAULT_EVENT_DETAILS = {
  festName: 'TECHNOVA 2K26',
  fullTitle: 'TECHNOVA 2K26 – National Level Technical Symposium',
  date: 'November 15, 2026',
  day: 'Sunday',
  formattedDate: 'Sunday, November 15, 2026',
  time: '09:30 AM – 04:30 PM (IST)',
  reportingTime: '08:30 AM (Registration Desk & Kit Collection)',
  venue: 'Main Auditorium & Computer Science Block',
  college: 'Ayya Nadar Janaki Ammal College (Autonomous)',
  address: 'Sivakasi – 626 124, Virudhunagar District, Tamil Nadu, India',
  fullLocation: 'Main Auditorium & CS Block, ANJAC (Autonomous), Sivakasi – 626 124',
  calendarStartDate: '20261115T040000Z', // 09:30 AM IST in UTC
  calendarEndDate: '20261115T110000Z',   // 04:30 PM IST in UTC
};

const CollegeRegistrationSuccess = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // 1. Initial State from query params, router state, or localStorage
  const queryParams = new URLSearchParams(location.search);
  const queryRegId = queryParams.get('id') || queryParams.get('regId') || queryParams.get('registrationId');

  const [collegeRegId, setCollegeRegId] = useState(() => {
    if (queryRegId) return queryRegId.trim();
    if (location.state?.collegeRegistrationId) return location.state.collegeRegistrationId;
    if (location.state?.collegeData?.collegeRegistrationId) return location.state.collegeData.collegeRegistrationId;
    return localStorage.getItem('registered_college_id') || '';
  });

  const [collegeData, setCollegeData] = useState(() => {
    if (location.state?.collegeData) return location.state.collegeData;
    const stored = localStorage.getItem('registered_college_data');
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (e) {}
    }
    const session = sessionStorage.getItem('college_registration_data');
    if (session) {
      try {
        return JSON.parse(session);
      } catch (e) {}
    }
    return null;
  });

  const [rawStudents, setRawStudents] = useState([]);
  const [events, setEvents] = useState([]);
  const [allCollegeIds, setAllCollegeIds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [copiedId, setCopiedId] = useState(false);
  const [searchMemberQuery, setSearchMemberQuery] = useState('');
  const [isResendingEmails, setIsResendingEmails] = useState(false);

  // Leader email edit state
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newLeaderEmail, setNewLeaderEmail] = useState('');
  const [emailUpdateLoading, setEmailUpdateLoading] = useState(false);
  const [emailUpdateError, setEmailUpdateError] = useState('');

  // Student email editing state (leader can edit any registered student's email)
  const [editingStudent, setEditingStudent] = useState(null);
  const [editingEmailInput, setEditingEmailInput] = useState('');
  const [studentEmailLoading, setStudentEmailLoading] = useState(false);
  const [studentEmailError, setStudentEmailError] = useState('');

  // Modal / Lookup for switching or searching other registrations
  const [lookupInput, setLookupInput] = useState('');
  const [showLookupModal, setShowLookupModal] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);

  // Popup state
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success',
    title: '',
    message: '',
  });

  // Intercollegiate Event Settings (updated by Admin)
  const [intercollegiateSettings, setIntercollegiateSettings] = useState(null);

  // Countdown timer state
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  // Load registration, events, and admin-set intercollegiate event settings
  const loadData = async (regId) => {
    setLoading(true);
    try {
      const [eventsList, allIds, eventSettings] = await Promise.all([
        userService.getPublicEvents().catch(() => []),
        userService.getAllCollegeRegistrationIds().catch(() => []),
        userService.getIntercollegiateEvent().catch(() => null),
      ]);
      setEvents(eventsList || []);
      setAllCollegeIds(allIds || []);
      if (eventSettings) {
        setIntercollegiateSettings(eventSettings);
      }

      let targetId = regId;

      if (targetId) {
        const regsList = await userService.getRegistrationsByCollege(targetId).catch(() => []);
        if (regsList && regsList.length > 0) {
          applyRegistrationRecords(regsList, targetId);
          setLoading(false);
          return;
        }
      }

      // If no ID or target ID returned no records, fetch the latest registration in the system
      const latestRegs = await userService.getLatestRegistration().catch(() => []);
      if (latestRegs && latestRegs.length > 0) {
        applyRegistrationRecords(latestRegs, latestRegs[0].collegeRegistrationId);
      }
    } catch (err) {
      console.error('Error loading registration data:', err);
      setAlertMsg({
        type: 'error',
        text: 'Failed to load registration records from the server.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(collegeRegId);
  }, [collegeRegId]);

  // Helper to process and set college and student data from registration records
  const applyRegistrationRecords = (regsList, idToUse) => {
    if (!Array.isArray(regsList) || regsList.length === 0) return false;

    setRawStudents(regsList);

    const first = regsList[0];
    const leader =
      regsList.find(
        (r) =>
          r.rollNumber === 'Leader' ||
          (collegeData?.leaderEmail && r.email?.toLowerCase() === collegeData.leaderEmail?.toLowerCase())
      ) || first;

    const vegCount = regsList.filter((r) => r.foodType === 'VEG').length;
    const nonVegCount = regsList.filter((r) => r.foodType === 'NON_VEG').length;

    const resolvedId = idToUse || first.collegeRegistrationId;

    const updated = {
      collegeRegistrationId: resolvedId,
      collegeName: first.college || collegeData?.collegeName || 'Registered College',
      departmentName: first.department || collegeData?.departmentName || 'Department of Computer Science',
      leaderName: leader.studentName || collegeData?.leaderName || 'Delegation Leader',
      leaderEmail: leader.email || collegeData?.leaderEmail || '',
      leaderPhone: leader.phone || collegeData?.leaderPhone || '',
      studentCount: regsList.length,
      vegCount,
      nonVegCount,
      lotName: first.lotName || collegeData?.lotName || location.state?.lotName || 'Delegation Lot',
      paymentStatus: first.paymentStatus || 'PAID',
      razorpayOrderId: first.razorpayOrderId || collegeData?.razorpayOrderId || 'order_completed',
      razorpayPaymentId: first.razorpayPaymentId || collegeData?.razorpayPaymentId || 'pay_completed',
      registeredAt: first.registeredAt || new Date().toISOString(),
    };

    setCollegeData(updated);
    setCollegeRegId(resolvedId);

    localStorage.setItem('registered_college_id', resolvedId);
    localStorage.setItem('registered_college_data', JSON.stringify(updated));

    return true;
  };

  // Group multiple competition entries per student so each participant appears cleanly once
  const consolidatedStudents = useMemo(() => {
    if (!rawStudents || rawStudents.length === 0) return [];

    const map = new Map();
    rawStudents.forEach((reg) => {
      const key = (reg.email || reg.studentName || '').toLowerCase().trim();
      if (!map.has(key)) {
        map.set(key, {
          id: reg.id,
          studentName: reg.studentName,
          rollNumber: reg.rollNumber,
          email: reg.email,
          phone: reg.phone,
          foodType: reg.foodType,
          competitions: [],
        });
      }
      const st = map.get(key);
      if (reg.rollNumber === 'Leader') st.rollNumber = 'Leader';
      if (reg.competition && reg.competition !== 'Unassigned') {
        reg.competition.split(',').forEach((comp) => {
          const c = comp.trim();
          if (c && !st.competitions.includes(c)) {
            st.competitions.push(c);
          }
        });
      }
    });

    return Array.from(map.values());
  }, [rawStudents]);

  // Match registered competitions to the admin-created event objects
  const registeredEventDetails = useMemo(() => {
    if (!events || events.length === 0 || !consolidatedStudents || consolidatedStudents.length === 0) return [];
    const compNames = new Set();
    consolidatedStudents.forEach((st) => {
      (st.competitions || []).forEach((c) => compNames.add(c.toLowerCase().trim()));
    });

    const matched = events.filter((ev) => compNames.has(ev.name.toLowerCase().trim()));
    // If no direct name match, return all published events so admin details are always available
    return matched.length > 0 ? matched : events.slice(0, 3);
  }, [events, consolidatedStudents]);

  // Active Intercollegiate Event Details (dynamically updated by Admin)
  const activeEventDetails = useMemo(() => {
    const rawDate = intercollegiateSettings?.eventDate || '2026-11-15';
    let formattedDate = DEFAULT_EVENT_DETAILS.formattedDate;
    let day = DEFAULT_EVENT_DETAILS.day;
    try {
      if (rawDate) {
        const parts = rawDate.split('-').map(Number);
        if (parts.length === 3 && !isNaN(parts[0]) && !isNaN(parts[1]) && !isNaN(parts[2])) {
          const dt = new Date(parts[0], parts[1] - 1, parts[2]);
          if (!isNaN(dt.getTime())) {
            formattedDate = dt.toLocaleDateString('en-US', {
              weekday: 'long',
              year: 'numeric',
              month: 'long',
              day: 'numeric',
            });
            day = dt.toLocaleDateString('en-US', { weekday: 'long' });
          }
        }
      }
    } catch (e) {
      console.warn('Error formatting event date:', e);
    }

    const festName = intercollegiateSettings?.eventName || DEFAULT_EVENT_DETAILS.festName;
    const time = intercollegiateSettings?.eventTime || DEFAULT_EVENT_DETAILS.time;
    const reportingTime = intercollegiateSettings?.reportingTime || DEFAULT_EVENT_DETAILS.reportingTime;
    const venue = intercollegiateSettings?.venue || DEFAULT_EVENT_DETAILS.venue;
    const address = intercollegiateSettings?.location || DEFAULT_EVENT_DETAILS.address;

    return {
      festName,
      fullTitle: `${festName} – National Level Technical Symposium`,
      rawDate,
      day,
      formattedDate,
      time,
      reportingTime,
      venue,
      college: DEFAULT_EVENT_DETAILS.college,
      address,
      fullLocation: `${venue}, ${address}`,
      dateStr: formattedDate,
      timeStr: time,
      reportingStr: reportingTime,
      venueStr: venue,
      placeStr: DEFAULT_EVENT_DETAILS.college,
      addressStr: address,
      fullLocationStr: `${venue}, ${address}`,
    };
  }, [intercollegiateSettings]);

  // Calculate live countdown target using the admin-updated event date & time
  const targetEventDate = useMemo(() => {
    try {
      const rawDate = activeEventDetails.rawDate; // e.g. "2026-11-15"
      const timeStr = activeEventDetails.time;    // e.g. "09:30 AM – 04:30 PM (IST)"
      const match = timeStr?.match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
      let hours = 9;
      let minutes = 30;
      if (match) {
        hours = parseInt(match[1], 10);
        minutes = parseInt(match[2], 10);
        const meridiem = match[3]?.toUpperCase();
        if (meridiem === 'PM' && hours < 12) hours += 12;
        if (meridiem === 'AM' && hours === 12) hours = 0;
      }
      const parts = rawDate.split('-').map(Number);
      if (parts.length === 3) {
        const target = new Date(parts[0], parts[1] - 1, parts[2], hours, minutes, 0);
        if (!isNaN(target.getTime())) {
          return target;
        }
      }
    } catch (e) {
      console.warn('Error computing target event date:', e);
    }
    return new Date('2026-11-15T09:30:00+05:30');
  }, [activeEventDetails]);

  // Live Countdown Timer effect
  useEffect(() => {
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const difference = targetEventDate.getTime() - now;
      if (difference <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        return;
      }

      setTimeLeft({
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
      });
    };

    calculateTimeLeft();
    const timer = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(timer);
  }, [targetEventDate]);

  // Filter members list based on user search query
  const filteredStudents = useMemo(() => {
    if (!searchMemberQuery.trim()) return consolidatedStudents;
    const q = searchMemberQuery.toLowerCase();
    return consolidatedStudents.filter(
      (s) =>
        s.studentName?.toLowerCase().includes(q) ||
        s.email?.toLowerCase().includes(q) ||
        s.rollNumber?.toLowerCase().includes(q) ||
        s.competitions?.some((c) => c.toLowerCase().includes(q))
    );
  }, [consolidatedStudents, searchMemberQuery]);

  // Copy registration ID to clipboard
  const handleCopyId = () => {
    if (!collegeRegId) return;
    navigator.clipboard.writeText(collegeRegId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2500);
  };

  // Leader Email Update Handler
  const handleSaveLeaderEmail = async () => {
    const trimmed = newLeaderEmail.trim().toLowerCase();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
    if (!trimmed || !emailRegex.test(trimmed)) {
      setEmailUpdateError('Please enter a valid email address (e.g. name@gmail.com).');
      return;
    }

    if (trimmed === (collegeData?.leaderEmail || '').toLowerCase()) {
      setIsEditingEmail(false);
      return;
    }

    setEmailUpdateLoading(true);
    setEmailUpdateError('');

    try {
      const res = await userService.updateLeaderEmail({
        collegeRegistrationId: collegeRegId,
        oldEmail: collegeData?.leaderEmail || '',
        newEmail: trimmed,
      });

      if (res && res.success) {
        // Update local collegeData
        const updatedCollege = {
          ...collegeData,
          leaderEmail: trimmed,
        };
        setCollegeData(updatedCollege);
        localStorage.setItem('registered_college_data', JSON.stringify(updatedCollege));

        // Update rawStudents and consolidatedStudents state
        setRawStudents((prev) =>
          prev.map((s) => {
            const isLeader =
              s.rollNumber === 'Leader' ||
              (collegeData?.leaderEmail && s.email?.toLowerCase() === collegeData.leaderEmail?.toLowerCase());
            if (isLeader) {
              return { ...s, email: trimmed };
            }
            return s;
          })
        );

        setIsEditingEmail(false);
        const successMsg = res.message || `Leader email updated successfully to ${trimmed}!`;
        setAlertMsg({ type: 'success', text: successMsg });
        setPopup({
          isOpen: true,
          type: 'success',
          title: 'Leader Email Updated',
          message: `The registered email address for Delegation Leader (${collegeData?.leaderName || 'Leader'}) has been updated to "${trimmed}". All future QR passes and notifications will be sent to this new address.`,
        });
      } else {
        setEmailUpdateError(res?.message || 'Failed to update email address.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Error updating leader email.';
      setEmailUpdateError(msg);
    } finally {
      setEmailUpdateLoading(false);
    }
  };

  // Leader Edit Registered Student Email Handler (for any team member)
  const handleSaveStudentEmail = async (oldEmail, studentName, isLeader) => {
    const trimmed = (editingEmailInput || '').trim().toLowerCase();
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,6}$/;
    if (!trimmed || !emailRegex.test(trimmed)) {
      setStudentEmailError('Please enter a valid email address (e.g. name@gmail.com).');
      return;
    }

    if (trimmed === (oldEmail || '').toLowerCase()) {
      setEditingStudent(null);
      setEditingEmailInput('');
      setStudentEmailError('');
      return;
    }

    // Check if new email is already assigned to another student in this team
    const alreadyTaken = consolidatedStudents.some(
      (s) => s.email?.toLowerCase() === trimmed && s.email?.toLowerCase() !== oldEmail?.toLowerCase()
    );
    if (alreadyTaken) {
      setStudentEmailError('This email is already assigned to another participant in your team.');
      return;
    }

    setStudentEmailLoading(true);
    setStudentEmailError('');

    try {
      const res = await userService.updateStudentEmail({
        collegeRegistrationId: collegeRegId,
        oldEmail: oldEmail || '',
        newEmail: trimmed,
      });

      if (res && res.success) {
        // If the edited student is the leader, sync leader details
        if (isLeader || oldEmail?.toLowerCase() === (collegeData?.leaderEmail || '').toLowerCase()) {
          const updatedCollege = {
            ...collegeData,
            leaderEmail: trimmed,
          };
          setCollegeData(updatedCollege);
          localStorage.setItem('registered_college_data', JSON.stringify(updatedCollege));
        }

        // Update rawStudents list
        setRawStudents((prev) =>
          prev.map((s) => {
            const matches = s.email?.toLowerCase() === oldEmail?.toLowerCase() ||
              (isLeader && s.rollNumber === 'Leader');
            if (matches) {
              return { ...s, email: trimmed };
            }
            return s;
          })
        );

        setEditingStudent(null);
        setEditingEmailInput('');
        setStudentEmailError('');
        const successMsg = `Email for ${studentName || 'student'} updated successfully to ${trimmed}!`;
        setAlertMsg({ type: 'success', text: successMsg });
        setPopup({
          isOpen: true,
          type: 'success',
          title: 'Student Email Updated',
          message: `The registered email address for "${studentName || 'Participant'}" has been updated to "${trimmed}". Click "Resend All QR Passes" to dispatch the updated pass to this address.`,
        });
      } else {
        setStudentEmailError(res?.message || 'Failed to update student email address.');
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Error updating student email.';
      setStudentEmailError(msg);
    } finally {
      setStudentEmailLoading(false);
    }
  };

  // Resend QR Passes to all participants
  const handleResendQrCodes = async () => {
    if (!collegeRegId) return;
    setIsResendingEmails(true);
    try {
      const res = await attendanceService.sendQrEmailsForCollege(collegeRegId);
      const msg = res.message || `Competition QR passes have been re-emailed to all ${consolidatedStudents.length} participants!`;
      setAlertMsg({ type: 'success', text: msg });
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'QR Passes Dispatched',
        message: msg,
      });
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to dispatch QR passes via email.';
      setAlertMsg({ type: 'error', text: errMsg });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Email Dispatch Failed',
        message: errMsg,
      });
    } finally {
      setIsResendingEmails(false);
    }
  };

  // Print delegation confirmation slip
  const handlePrint = () => {
    window.print();
  };

  // Google Calendar Reminder Link generator with dynamic admin-configured Event Details
  const getGoogleCalendarUrl = () => {
    const title = encodeURIComponent(`${activeEventDetails.festName} - Intercollegiate Fest Event Day`);
    const details = encodeURIComponent(
      `Official Event Day for ${activeEventDetails.festName}!\nCollege Delegation: ${collegeData?.collegeName || 'Participating College'}\nRegistration ID: ${collegeRegId}\nAssigned Lot: ${collegeData?.lotName || 'N/A'}\nDate: ${activeEventDetails.formattedDate}\nTiming: ${activeEventDetails.time}\nReporting: ${activeEventDetails.reportingTime}\nVenue: ${activeEventDetails.venue}\nLocation: ${activeEventDetails.fullLocation}\n\nPlease bring your physical College ID Card and individual QR Passes.`
    );
    const locationStr = encodeURIComponent(activeEventDetails.fullLocation);
    const rawDigits = (activeEventDetails.rawDate || '2026-11-15').replace(/[^0-9]/g, '');
    const startDate = `${rawDigits}T040000Z`;
    const endDate = `${rawDigits}T110000Z`;
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${startDate}/${endDate}&details=${details}&location=${locationStr}`;
  };

  // Download iCal (.ics) Calendar File with dynamic admin-configured Event Details
  const handleDownloadIcs = () => {
    const rawDigits = (activeEventDetails.rawDate || '2026-11-15').replace(/[^0-9]/g, '');
    const startDate = `${rawDigits}T040000Z`;
    const endDate = `${rawDigits}T110000Z`;

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      `PRODID:-//${activeEventDetails.festName}//Event Management//EN`,
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `SUMMARY:${activeEventDetails.festName} - Intercollegiate Fest Event Day`,
      `DESCRIPTION:Official event participation for ${collegeData?.collegeName || 'Delegation'}. Reg ID: ${collegeRegId}. Assigned Lot: ${collegeData?.lotName || 'N/A'}. Date: ${activeEventDetails.formattedDate}. Time: ${activeEventDetails.time}. Venue: ${activeEventDetails.fullLocation}. Bring College ID & QR code pass.`,
      `LOCATION:${activeEventDetails.fullLocation}`,
      `DTSTART:${startDate}`,
      `DTEND:${endDate}`,
      'STATUS:CONFIRMED',
      'BEGIN:VALARM',
      'TRIGGER:-PT24H',
      'ACTION:DISPLAY',
      `DESCRIPTION:Reminder: ${activeEventDetails.festName} is tomorrow at ${activeEventDetails.venue}! Check your QR passes.`,
      'END:VALARM',
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${activeEventDetails.festName}-${collegeRegId || 'Event'}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Lookup another registration ID
  const handleLookupSubmit = async (e) => {
    e.preventDefault();
    const id = lookupInput.trim();
    if (!id) {
      setLookupError('Please enter a College Registration ID.');
      return;
    }
    setIsLookingUp(true);
    setLookupError('');
    try {
      const data = await userService.getRegistrationsByCollege(id);
      if (Array.isArray(data) && data.length > 0) {
        applyRegistrationRecords(data, id);
        setShowLookupModal(false);
        setLookupInput('');
        setAlertMsg({ type: 'success', text: `Loaded registration details for ${data[0].college || id}!` });
      } else {
        setLookupError(`No registration found with ID "${id}". Please verify and try again.`);
      }
    } catch (err) {
      setLookupError('Could not find registration. Ensure ID is correct (e.g. CR-2026-xxxxx).');
    } finally {
      setIsLookingUp(false);
    }
  };

  // Switch delegation via dropdown
  const handleSelectDelegation = async (selectedId) => {
    if (!selectedId) return;
    loadData(selectedId);
  };

  // Register another college (clear local cache with confirmation)
  const handleRegisterAnother = () => {
    if (window.confirm('Do you want to start a new college delegation registration? You can always look up this registration again using your Registration ID.')) {
      sessionStorage.removeItem('college_registration_data');
      sessionStorage.removeItem('college_students_data');
      navigate('/college-registration');
    }
  };

  const totalFee = (consolidatedStudents.length || collegeData?.studentCount || 1) * RATE_PER_STUDENT;

  // Empty state if database has no registrations at all
  if (!loading && (!collegeRegId || consolidatedStudents.length === 0)) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', padding: '60px 20px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ background: 'var(--white)', borderRadius: '24px', padding: '48px 36px', maxWidth: '560px', width: '100%', textAlign: 'center', boxShadow: 'var(--shadow-lg)', border: '1px solid var(--border-light)' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '18px', background: '#E8EEFB', color: 'var(--primary-blue)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: '2rem', marginBottom: '20px' }}>
            🎓
          </div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 12px 0' }}>
            No Active College Registration Found
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem', lineHeight: 1.6, margin: '0 0 28px 0' }}>
            You haven't completed a college delegation registration yet on this browser, or your registration ID is not linked.
          </p>

          <form onSubmit={handleLookupSubmit} style={{ marginBottom: '24px' }}>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                placeholder="Enter Registration ID (e.g. CR-2026-98092)"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                style={{
                  flex: 1,
                  padding: '12px 16px',
                  borderRadius: '10px',
                  border: '1px solid var(--border-blue)',
                  fontSize: '0.92rem',
                  outline: 'none',
                }}
              />
              <button
                type="submit"
                disabled={isLookingUp}
                style={{
                  background: 'var(--gradient-primary)',
                  border: 'none',
                  color: 'var(--white)',
                  borderRadius: '10px',
                  padding: '0 20px',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                  cursor: isLookingUp ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                }}
              >
                {isLookingUp ? <FiRefreshCw className="spin" /> : <FiSearch />}
                <span>Find</span>
              </button>
            </div>
            {lookupError && (
              <div style={{ marginTop: '10px' }}>
                <Alert type="error" message={lookupError} onClose={() => setLookupError('')} />
              </div>
            )}
          </form>

          <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
            <button
              onClick={() => navigate('/college-registration')}
              style={{
                background: 'linear-gradient(135deg, #10B981, #059669)',
                border: 'none',
                color: 'var(--white)',
                padding: '12px 28px',
                borderRadius: '10px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <span>Register College Now</span>
              <FiArrowRight />
            </button>
            <button
              onClick={() => navigate('/events')}
              style={{
                background: 'var(--white)',
                border: '1px solid var(--border-blue)',
                color: 'var(--primary-blue)',
                padding: '12px 24px',
                borderRadius: '10px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Browse Events
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="registration-success-page" style={{ minHeight: '100vh', background: 'var(--bg-canvas)', color: 'var(--text-primary)', paddingBottom: '80px' }}>
      {/* ── Top Header Bar ── */}
      <header
        className="no-print"
        style={{
          background: 'var(--white)',
          borderBottom: '1px solid var(--border-light)',
          padding: '14px 28px',
          position: 'sticky',
          top: 0,
          zIndex: 90,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          boxShadow: '0 2px 10px rgba(27, 84, 181, 0.05)',
          flexWrap: 'wrap',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #10b981, #059669)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--white)',
              fontSize: '1.3rem',
              fontWeight: 800,
              boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
            }}
          >
            ✓
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '1.18rem', fontWeight: 800, color: 'var(--primary-blue)', letterSpacing: '-0.01em' }}>
                {activeEventDetails.festName}
              </span>
              <span
                style={{
                  fontSize: '0.72rem',
                  color: '#059669',
                  padding: '2px 9px',
                  borderRadius: '9999px',
                  background: '#ECFDF5',
                  border: '1px solid #A7F3D0',
                  fontWeight: 800,
                  letterSpacing: '0.5px',
                }}
              >
                REGISTRATION CONFIRMED
              </span>
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Official Delegation Summary & Participant Passes
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {/* Delegation Quick Selector if multiple exist */}
          {allCollegeIds.length > 1 && (
            <select
              value={collegeRegId}
              onChange={(e) => handleSelectDelegation(e.target.value)}
              style={{
                background: '#F8FAFD',
                border: '1px solid var(--border-blue)',
                color: 'var(--primary-blue)',
                padding: '8px 12px',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
              }}
              title="Switch viewed college delegation"
            >
              {allCollegeIds.map((id) => (
                <option key={id} value={id}>
                  Delegation ID: {id}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={handlePrint}
            style={{
              background: 'var(--white)',
              border: '1px solid var(--border-blue)',
              color: 'var(--primary-blue)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 16px',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              transition: 'all 0.2s',
            }}
          >
            <FiPrinter size={15} />
            <span>Print Receipt</span>
          </button>

          <button
            type="button"
            onClick={() => setShowLookupModal(true)}
            style={{
              background: '#F1F5F9',
              border: '1px solid #CBD5E1',
              color: 'var(--text-secondary)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 14px',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
            title="Search or switch registration ID"
          >
            <FiSearch size={15} />
            <span>Find ID</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/events')}
            style={{
              background: 'var(--gradient-primary)',
              border: 'none',
              color: 'var(--white)',
              borderRadius: 'var(--radius-md)',
              padding: '8px 18px',
              fontSize: '0.85rem',
              fontWeight: 700,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <span>Event Catalog</span>
            <FiArrowRight size={15} />
          </button>
        </div>
      </header>

      {/* ── Main Container ── */}
      <div style={{ maxWidth: '1180px', margin: '0 auto', padding: '28px 20px' }}>
        {alertMsg.text && (
          <div className="no-print" style={{ marginBottom: '20px' }}>
            <Alert
              type={alertMsg.type}
              message={alertMsg.text}
              onClose={() => setAlertMsg({ type: '', text: '' })}
            />
          </div>
        )}

        {/* ── 1. Hero Celebration Card ── */}
        <section
          style={{
            background: 'linear-gradient(135deg, #0F172A 0%, #1E3A8A 55%, #1D4ED8 100%)',
            borderRadius: '24px',
            padding: '36px 32px',
            marginBottom: '28px',
            color: 'var(--white)',
            boxShadow: '0 20px 40px rgba(15, 23, 42, 0.25)',
            position: 'relative',
            overflow: 'hidden',
          }}
        >
          {/* Background Decorative Rings */}
          <div
            style={{
              position: 'absolute',
              top: '-60px',
              right: '-60px',
              width: '260px',
              height: '260px',
              borderRadius: '50%',
              background: 'radial-gradient(circle, rgba(59, 130, 246, 0.3) 0%, rgba(255, 255, 255, 0) 70%)',
              pointerEvents: 'none',
            }}
          />

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '24px', position: 'relative', zIndex: 1 }}>
            <div style={{ maxWidth: '680px' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'rgba(16, 185, 129, 0.2)',
                  border: '1px solid rgba(16, 185, 129, 0.4)',
                  color: '#34D399',
                  borderRadius: '9999px',
                  padding: '5px 14px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  marginBottom: '14px',
                }}
              >
                <FiCheckCircle size={15} />
                <span>PAYMENT VERIFIED & OFFICIAL ENTRY CONFIRMED</span>
              </div>

              <h1 style={{ fontSize: '2.35rem', fontWeight: 900, margin: '0 0 10px 0', lineHeight: 1.2, letterSpacing: '-0.02em' }}>
                {collegeData?.collegeName || 'College Delegation Registered!'}
              </h1>
              <p style={{ fontSize: '1.05rem', color: '#CBD5E1', margin: '0 0 18px 0', lineHeight: 1.5 }}>
                {collegeData?.departmentName || 'Technical Department'} &bull; {consolidatedStudents.length || collegeData?.studentCount || 0} Registered Participants
              </p>

              {/* ID and Lot Pills */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div
                  style={{
                    background: 'rgba(255, 255, 255, 0.12)',
                    border: '1px solid rgba(255, 255, 255, 0.25)',
                    borderRadius: '12px',
                    padding: '8px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                  }}
                >
                  <span style={{ fontSize: '0.78rem', color: '#94A3B8', textTransform: 'uppercase', fontWeight: 700 }}>
                    Registration ID:
                  </span>
                  <span style={{ fontSize: '1.05rem', fontWeight: 800, color: '#FFFFFF', letterSpacing: '0.5px' }}>
                    {collegeRegId || 'N/A'}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyId}
                    className="no-print"
                    style={{
                      background: copiedId ? '#10B981' : 'rgba(255, 255, 255, 0.2)',
                      border: 'none',
                      color: '#FFFFFF',
                      borderRadius: '6px',
                      padding: '4px 8px',
                      cursor: 'pointer',
                      fontSize: '0.75rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      transition: 'all 0.2s',
                    }}
                    title="Copy Registration ID"
                  >
                    {copiedId ? <FiCheck size={13} /> : <FiCopy size={13} />}
                    <span>{copiedId ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>

                {collegeData?.lotName && (
                  <div
                    style={{
                      background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.25), rgba(217, 119, 6, 0.25))',
                      border: '1px solid rgba(251, 191, 36, 0.5)',
                      borderRadius: '12px',
                      padding: '8px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <FiAward size={18} color="#FBBF24" />
                    <div>
                      <span style={{ fontSize: '0.72rem', color: '#FCD34D', textTransform: 'uppercase', fontWeight: 700, display: 'block' }}>
                        Assigned Lot Name
                      </span>
                      <strong style={{ fontSize: '1.05rem', color: '#FEF3C7', fontWeight: 900 }}>
                        {collegeData.lotName}
                      </strong>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Total Paid Badge */}
            <div
              style={{
                background: 'rgba(255, 255, 255, 0.08)',
                border: '1px solid rgba(255, 255, 255, 0.18)',
                borderRadius: '18px',
                padding: '20px 26px',
                textAlign: 'right',
                minWidth: '220px',
                backdropFilter: 'blur(10px)',
              }}
            >
              <div style={{ fontSize: '0.75rem', color: '#94A3B8', textTransform: 'uppercase', fontWeight: 700 }}>
                Registration Fee (PAID)
              </div>
              <div style={{ fontSize: '2.2rem', fontWeight: 900, color: '#34D399', margin: '4px 0', letterSpacing: '-0.5px' }}>
                ₹{totalFee.toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#CBD5E1' }}>
                Payment Status: <strong style={{ color: '#34D399' }}>VERIFIED (PAID)</strong>
              </div>
            </div>
          </div>
        </section>

        {/* ── 2. Official Default Event Date, Time, Venue & Live Countdown ── */}
        <section
          style={{
            background: 'var(--white)',
            border: '2px solid var(--border-blue)',
            borderRadius: '20px',
            padding: '28px 28px',
            marginBottom: '28px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', marginBottom: '22px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '14px',
                  background: 'var(--gradient-soft-blue)',
                  border: '1px solid var(--border-blue)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary-blue)',
                  fontSize: '1.5rem',
                }}
              >
                ⏰
              </div>
              <div>
                <div style={{ fontSize: '0.8rem', color: 'var(--primary-blue)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Official Event Reminder
                </div>
                <h2 style={{ fontSize: '1.45rem', fontWeight: 800, margin: '2px 0 0 0', color: 'var(--text-primary)' }}>
                  Event Schedule, Timing & Location Details
                </h2>
              </div>
            </div>

            {/* Calendar Buttons */}
            <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <a
                href={getGoogleCalendarUrl()}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  background: '#F0F9FF',
                  border: '1px solid #BAE6FD',
                  color: '#0369A1',
                  borderRadius: '10px',
                  padding: '9px 16px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s',
                }}
              >
                <FiCalendar size={15} />
                <span>Google Calendar</span>
                <FiExternalLink size={13} />
              </a>

              <button
                type="button"
                onClick={handleDownloadIcs}
                style={{
                  background: 'var(--white)',
                  border: '1px solid var(--border-blue)',
                  color: 'var(--primary-blue)',
                  borderRadius: '10px',
                  padding: '9px 16px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  transition: 'all 0.2s',
                }}
              >
                <FiDownload size={15} />
                <span>Download .ICS Reminder</span>
              </button>
            </div>
          </div>

          {/* Schedule Top Row (Live Countdown + Default Date & Timing + Default Place & Venue) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '18px',
              background: 'var(--bg-canvas)',
              borderRadius: '16px',
              padding: '22px 24px',
              marginBottom: '20px',
            }}
          >
            {/* Live Countdown Box */}
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 700, marginBottom: '8px', textTransform: 'uppercase' }}>
                ⏳ Live Countdown to Event
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '10px', padding: '10px 14px', minWidth: '60px' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--primary-blue)', lineHeight: 1 }}>{timeLeft.days}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, marginTop: '3px' }}>DAYS</div>
                </div>
                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '10px', padding: '10px 14px', minWidth: '60px' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--primary-blue)', lineHeight: 1 }}>{String(timeLeft.hours).padStart(2, '0')}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, marginTop: '3px' }}>HOURS</div>
                </div>
                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '10px', padding: '10px 14px', minWidth: '60px' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: 'var(--primary-blue)', lineHeight: 1 }}>{String(timeLeft.minutes).padStart(2, '0')}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, marginTop: '3px' }}>MINS</div>
                </div>
                <span style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-muted)' }}>:</span>
                <div style={{ textAlign: 'center', background: 'var(--white)', border: '1px solid var(--border-blue)', borderRadius: '10px', padding: '10px 14px', minWidth: '60px' }}>
                  <div style={{ fontSize: '1.6rem', fontWeight: 900, color: '#059669', lineHeight: 1 }}>{String(timeLeft.seconds).padStart(2, '0')}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700, marginTop: '3px' }}>SECS</div>
                </div>
              </div>
            </div>

            {/* Admin-Configured Event Date & Timing Card */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', background: 'var(--white)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#E8EEFB', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <FiCalendar size={26} color="#1B54B5" />
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Official Event Date & Timing</div>
                <div style={{ fontSize: '1.08rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                  {activeEventDetails.formattedDate}
                </div>
                <div style={{ fontSize: '0.82rem', color: '#059669', fontWeight: 700, marginTop: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <FiClock size={13} />
                  <span>{activeEventDetails.time}</span>
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  Reporting: {activeEventDetails.reportingTime}
                </div>
              </div>
            </div>

            {/* Admin-Configured Event Place & Campus Location Card */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', background: 'var(--white)', padding: '18px 20px', borderRadius: '12px', border: '1px solid var(--border-light)' }}>
              <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#ECFDF5', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <FiMapPin size={26} color="#059669" />
              </div>
              <div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Official Venue & Place</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                  {activeEventDetails.venue}
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--primary-blue)', fontWeight: 600, marginTop: '2px' }}>
                  {activeEventDetails.college}
                </div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                  {activeEventDetails.address}
                </div>
              </div>
            </div>
          </div>

          {/* Registered Competitions Detailed Grid with Admin-Configured Schedule */}
          {registeredEventDetails && registeredEventDetails.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <div style={{ fontSize: '0.88rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '12px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <FiTag color="var(--primary-blue)" />
                <span>Registered Competitions & Venue Allocation ({registeredEventDetails.length})</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '14px' }}>
                {registeredEventDetails.map((ev) => (
                  <div
                    key={ev.id}
                    style={{
                      background: 'var(--white)',
                      border: '1px solid var(--border-blue)',
                      borderRadius: '12px',
                      padding: '16px',
                      boxShadow: '0 2px 6px rgba(27, 84, 181, 0.05)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
                      <strong style={{ fontSize: '1.02rem', color: 'var(--primary-blue)' }}>{ev.name}</strong>
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '12px',
                          background: ev.category?.toLowerCase() === 'technical' ? '#E8EEFB' : '#FEF3C7',
                          color: ev.category?.toLowerCase() === 'technical' ? 'var(--primary-blue)' : '#92400E',
                        }}
                      >
                        {ev.category || 'Event'}
                      </span>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <FiCalendar color="#1B54B5" size={14} />
                        <span><strong>Event Date:</strong> {activeEventDetails.formattedDate}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <FiClock color="#059669" size={14} />
                        <span><strong>Time Slot:</strong> <strong style={{ color: '#047857' }}>{ev.time || '10:00 AM – 01:00 PM'}</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <FiMapPin color="#DC2626" size={14} />
                        <span><strong>Venue / Place:</strong> <strong style={{ color: 'var(--text-primary)' }}>{ev.venue ? `${ev.venue} (${activeEventDetails.college})` : activeEventDetails.fullLocation}</strong></span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <FiUser color="#64748B" size={14} />
                        <span><strong>Faculty / Lead:</strong> {ev.organizingStaffName || ev.organizerName || 'Department Faculty Coordinator'}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Event Day Checklist */}
          <div style={{ background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '12px', padding: '16px 20px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#92400E', fontWeight: 800, fontSize: '0.9rem', marginBottom: '8px' }}>
              <FiAlertCircle size={16} />
              <span>Delegation Guidelines for Event Day:</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: '22px', color: '#78350F', fontSize: '0.85rem', lineHeight: '1.6' }}>
              <li><strong>Physical College ID:</strong> All registered team members must present their authentic College ID card at the entry gate.</li>
              <li><strong>Digital QR Pass:</strong> Distinct QR code passes have been emailed to each participant's individual email. Keep it handy on your phone or print a hard copy.</li>
              <li><strong>Lot Identification:</strong> During competition roll-calls, teams will be summoned by your assigned Lot Name: <strong style={{ color: '#1B54B5' }}>"{collegeData?.lotName || 'Your Assigned Lot'}"</strong>.</li>
              <li><strong>Dietary Arrangements:</strong> Meal badges will be allocated at registration matching your chosen preferences ({collegeData?.vegCount || 0} Veg / {collegeData?.nonVegCount || 0} Non-Veg).</li>
            </ul>
          </div>
        </section>

        {/* ── 3. College & Delegation Summary Cards (with Leader Email Edit) ── */}
        <section style={{ marginBottom: '28px' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <FiFileText color="var(--primary-blue)" />
            <span>Registration Details</span>
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
            {/* Card 1: College Info */}
            <div style={{ background: 'var(--white)', border: '1px solid var(--border-light)', borderRadius: '16px', padding: '20px', boxShadow: 'var(--shadow-xs)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#E8EEFB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-blue)' }}>
                  🏛️
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Institution</div>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>{collegeData?.collegeName || 'N/A'}</strong>
                </div>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', paddingLeft: '46px' }}>
                Department: <strong>{collegeData?.departmentName || 'Computer Science'}</strong>
              </div>
            </div>

            {/* Card 2: Delegation Leader Info (with Inline Email Edit) */}
            <div
              id="delegation-leader-card"
              style={{
                background: 'var(--white)',
                border: isEditingEmail ? '2px solid var(--primary-blue)' : '1px solid var(--border-light)',
                borderRadius: '16px',
                padding: '20px',
                boxShadow: isEditingEmail ? '0 4px 16px rgba(27, 84, 181, 0.12)' : 'var(--shadow-xs)',
                transition: 'all 0.2s',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#FEF3C7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#D97706' }}>
                    <FiUser size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Delegation Leader</div>
                    <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>{collegeData?.leaderName || 'N/A'}</strong>
                  </div>
                </div>

                {!isEditingEmail && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewLeaderEmail(collegeData?.leaderEmail || '');
                      setIsEditingEmail(true);
                      setEmailUpdateError('');
                    }}
                    className="no-print"
                    style={{
                      background: '#E8EEFB',
                      border: '1px solid var(--border-blue)',
                      color: 'var(--primary-blue)',
                      borderRadius: '8px',
                      padding: '4px 10px',
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      transition: 'all 0.2s',
                    }}
                    title="Edit registered email ID for delegation leader"
                  >
                    <FiEdit2 size={12} />
                    <span>Edit Email</span>
                  </button>
                )}
              </div>

              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', paddingLeft: '46px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {/* Editable Registered Email Section */}
                {isEditingEmail ? (
                  <div style={{ background: '#F8FAFD', border: '1px solid var(--border-blue)', borderRadius: '10px', padding: '12px', marginTop: '2px' }}>
                    <div style={{ fontSize: '0.78rem', fontWeight: 800, color: 'var(--primary-blue)', marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <FiMail size={13} />
                      <span>Update Registered Email ID:</span>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap', marginBottom: '6px' }}>
                      <input
                        type="email"
                        value={newLeaderEmail}
                        onChange={(e) => {
                          setNewLeaderEmail(e.target.value);
                          if (emailUpdateError) setEmailUpdateError('');
                        }}
                        placeholder="e.g. leader.email@gmail.com"
                        style={{
                          flex: 1,
                          minWidth: '220px',
                          padding: '7px 12px',
                          borderRadius: '8px',
                          border: emailUpdateError ? '1px solid #EF4444' : '1px solid var(--border-blue)',
                          fontSize: '0.85rem',
                          outline: 'none',
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleSaveLeaderEmail}
                        disabled={emailUpdateLoading}
                        style={{
                          background: 'linear-gradient(135deg, #10B981, #059669)',
                          border: 'none',
                          color: '#ffffff',
                          borderRadius: '8px',
                          padding: '7px 16px',
                          fontSize: '0.82rem',
                          fontWeight: 700,
                          cursor: emailUpdateLoading ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
                        }}
                      >
                        {emailUpdateLoading ? <FiRefreshCw className="spin" size={12} /> : <FiCheck size={14} />}
                        <span>Save Email</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsEditingEmail(false);
                          setEmailUpdateError('');
                        }}
                        disabled={emailUpdateLoading}
                        style={{
                          background: 'var(--white)',
                          border: '1px solid #CBD5E1',
                          color: 'var(--text-secondary)',
                          borderRadius: '8px',
                          padding: '7px 12px',
                          fontSize: '0.82rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                    {emailUpdateError ? (
                      <div style={{ color: '#DC2626', fontSize: '0.75rem', fontWeight: 600 }}>
                        {emailUpdateError}
                      </div>
                    ) : (
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        All passes and communications will be sent to this email address.
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span>
                      Email: <a href={`mailto:${collegeData?.leaderEmail}`} style={{ color: 'var(--primary-blue)', textDecoration: 'none', fontWeight: 700 }}>{collegeData?.leaderEmail || 'N/A'}</a>
                    </span>
                  </div>
                )}
                <div>Phone: <strong>{collegeData?.leaderPhone || 'N/A'}</strong></div>
              </div>
            </div>

            {/* Card 3: Meal & Headcount */}
            <div style={{ background: 'var(--white)', border: '1px solid var(--border-light)', borderRadius: '16px', padding: '20px', boxShadow: 'var(--shadow-xs)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#E8EEFB', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary-blue)' }}>
                  <FiUsers size={18} />
                </div>
                <div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase' }}>Participants & Meals</div>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>{consolidatedStudents.length || collegeData?.studentCount || 0} Total Members</strong>
                </div>
              </div>
              <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', paddingLeft: '46px', display: 'flex', gap: '14px', alignItems: 'center' }}>
                <span style={{ background: '#ECFDF5', color: '#047857', padding: '3px 10px', borderRadius: '20px', fontWeight: 700, fontSize: '0.8rem', border: '1px solid #A7F3D0' }}>
                  🥗 Veg: {collegeData?.vegCount || 0}
                </span>
                <span style={{ background: '#FEF2F2', color: '#B91C1C', padding: '3px 10px', borderRadius: '20px', fontWeight: 700, fontSize: '0.8rem', border: '1px solid #FECACA' }}>
                  🍗 Non-Veg: {collegeData?.nonVegCount || 0}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ── 4. Team Members & Competitions Table ── */}
        <section
          style={{
            background: 'var(--white)',
            border: '1px solid var(--border-light)',
            borderRadius: '20px',
            padding: '28px',
            boxShadow: 'var(--shadow-sm)',
            marginBottom: '28px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px', marginBottom: '20px' }}>
            <div>
              <h3 style={{ fontSize: '1.35rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiUsers color="var(--primary-blue)" />
                <span>Team Members & Competition Assignments ({consolidatedStudents.length})</span>
              </h3>
              <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                All participants registered under {collegeData?.collegeName || 'your college'}
              </p>
            </div>

            <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {/* Member Search input */}
              <div style={{ position: 'relative', width: '240px' }}>
                <FiSearch style={{ position: 'absolute', left: '12px', top: '10px', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  placeholder="Filter member or event..."
                  value={searchMemberQuery}
                  onChange={(e) => setSearchMemberQuery(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 12px 8px 34px',
                    borderRadius: '8px',
                    border: '1px solid var(--border-light)',
                    fontSize: '0.85rem',
                    boxSizing: 'border-box',
                    outline: 'none',
                  }}
                />
              </div>

              {/* Resend QR Passes button */}
              <button
                type="button"
                onClick={handleResendQrCodes}
                disabled={isResendingEmails}
                style={{
                  background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                  border: 'none',
                  color: 'var(--white)',
                  borderRadius: '8px',
                  padding: '9px 16px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  cursor: isResendingEmails ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  boxShadow: '0 2px 8px rgba(2, 132, 199, 0.25)',
                  opacity: isResendingEmails ? 0.7 : 1,
                }}
              >
                {isResendingEmails ? (
                  <>
                    <FiRefreshCw className="spin" size={14} />
                    <span>Sending Passes...</span>
                  </>
                ) : (
                  <>
                    <FiMail size={14} />
                    <span>Resend All QR Passes</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Leader Email Editing Privilege Notice */}
          <div style={{ background: '#F0F9FF', border: '1px solid #BAE6FD', borderRadius: '12px', padding: '12px 18px', marginBottom: '16px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div style={{ width: '28px', height: '28px', borderRadius: '8px', background: '#E0F2FE', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0284C7' }}>
                <FiEdit2 size={14} />
              </div>
              <div style={{ fontSize: '0.84rem', color: '#0369A1' }}>
                <strong>Leader Access:</strong> You can edit the registered email ID for <strong>any team member</strong> below. New competition QR passes can be dispatched anytime.
              </div>
            </div>
            <span style={{ fontSize: '0.74rem', background: '#E0F2FE', color: '#0369A1', fontWeight: 800, padding: '3px 10px', borderRadius: '20px' }}>
              {consolidatedStudents.length} Participant{consolidatedStudents.length === 1 ? '' : 's'}
            </span>
          </div>

          {/* Table Container */}
          {filteredStudents.length > 0 ? (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: '#F8FAFD', borderBottom: '2px solid var(--border-light)', color: 'var(--text-secondary)' }}>
                    <th style={{ padding: '12px 14px', fontWeight: 700 }}>#</th>
                    <th style={{ padding: '12px 14px', fontWeight: 700 }}>Participant Name</th>
                    <th style={{ padding: '12px 14px', fontWeight: 700 }}>Roll No / ID</th>
                    <th style={{ padding: '12px 14px', fontWeight: 700 }}>Email Address (Editable)</th>
                    <th style={{ padding: '12px 14px', fontWeight: 700 }}>Assigned Competition(s)</th>
                    <th style={{ padding: '12px 14px', fontWeight: 700 }}>Pass Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((student, idx) => {
                    const isLeader =
                      student.rollNumber === 'Leader' ||
                      (collegeData?.leaderEmail && student.email?.toLowerCase() === collegeData.leaderEmail?.toLowerCase());

                    return (
                      <tr
                        key={student.id || idx}
                        style={{
                          borderBottom: '1px solid var(--border-light)',
                          background: isLeader ? '#F0F9FF' : idx % 2 === 0 ? 'var(--white)' : '#FAFCFF',
                        }}
                      >
                        <td style={{ padding: '14px', fontWeight: 600, color: 'var(--text-muted)' }}>
                          {idx + 1}
                        </td>
                        <td style={{ padding: '14px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <strong style={{ color: 'var(--text-primary)', fontSize: '0.92rem' }}>
                              {student.studentName}
                            </strong>
                            {isLeader && (
                              <span
                                style={{
                                  background: 'linear-gradient(135deg, #F59E0B, #D97706)',
                                  color: '#FFFFFF',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: '9999px',
                                  letterSpacing: '0.5px',
                                }}
                              >
                                LEADER
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '14px', color: 'var(--text-secondary)', fontWeight: 600 }}>
                          {student.rollNumber || `S${idx + 1}`}
                        </td>
                        <td style={{ padding: '10px 14px', color: 'var(--text-secondary)' }}>
                          {editingStudent?.oldEmail?.toLowerCase() === student.email?.toLowerCase() ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <input
                                  type="email"
                                  value={editingEmailInput}
                                  onChange={(e) => {
                                    setEditingEmailInput(e.target.value);
                                    if (studentEmailError) setStudentEmailError('');
                                  }}
                                  placeholder="student.email@gmail.com"
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '6px',
                                    border: studentEmailError ? '1px solid #EF4444' : '1px solid var(--border-blue)',
                                    fontSize: '0.84rem',
                                    outline: 'none',
                                    minWidth: '210px',
                                  }}
                                  autoFocus
                                />
                                <button
                                  type="button"
                                  onClick={() => handleSaveStudentEmail(student.email, student.studentName, isLeader)}
                                  disabled={studentEmailLoading}
                                  style={{
                                    background: 'linear-gradient(135deg, #10B981, #059669)',
                                    border: 'none',
                                    color: '#ffffff',
                                    borderRadius: '6px',
                                    padding: '6px 12px',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                    cursor: studentEmailLoading ? 'not-allowed' : 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                  }}
                                  title="Save Email"
                                >
                                  {studentEmailLoading ? <FiRefreshCw className="spin" size={11} /> : <FiCheck size={13} />}
                                  <span>Save</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingStudent(null);
                                    setEditingEmailInput('');
                                    setStudentEmailError('');
                                  }}
                                  disabled={studentEmailLoading}
                                  style={{
                                    background: 'var(--white)',
                                    border: '1px solid #CBD5E1',
                                    color: 'var(--text-secondary)',
                                    borderRadius: '6px',
                                    padding: '6px 8px',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                  }}
                                  title="Cancel"
                                >
                                  <FiX size={13} />
                                </button>
                              </div>
                              {studentEmailError && (
                                <div style={{ color: '#DC2626', fontSize: '0.74rem', fontWeight: 600 }}>
                                  {studentEmailError}
                                </div>
                              )}
                            </div>
                          ) : (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <span style={{ fontWeight: isLeader ? 700 : 500, color: isLeader ? 'var(--text-primary)' : 'inherit' }}>
                                {student.email}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudent({ oldEmail: student.email, studentName: student.studentName, isLeader });
                                  setEditingEmailInput(student.email || '');
                                  setStudentEmailError('');
                                }}
                                className="no-print"
                                style={{
                                  background: '#E8EEFB',
                                  border: '1px solid var(--border-blue)',
                                  color: 'var(--primary-blue)',
                                  borderRadius: '5px',
                                  padding: '3px 8px',
                                  fontSize: '0.74rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '4px',
                                  transition: 'all 0.15s ease',
                                }}
                                title={`Leader Action: Edit Email for ${student.studentName}`}
                              >
                                <FiEdit2 size={11} />
                                <span>Edit</span>
                              </button>
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '14px' }}>
                          {student.competitions && student.competitions.length > 0 ? (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                              {student.competitions.map((compName, cIdx) => (
                                <span
                                  key={cIdx}
                                  style={{
                                    background: '#E8EEFB',
                                    border: '1px solid var(--border-blue)',
                                    color: 'var(--primary-blue)',
                                    padding: '3px 9px',
                                    borderRadius: '6px',
                                    fontSize: '0.78rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  {compName}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.82rem' }}>
                              Delegation Attendee
                            </span>
                          )}
                        </td>
                        <td style={{ padding: '14px' }}>
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              color: '#059669',
                              fontWeight: 700,
                              fontSize: '0.8rem',
                            }}
                          >
                            <FiCheckCircle size={14} />
                            <span>QR Pass Emailed</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
              No members found matching "{searchMemberQuery}".
            </div>
          )}
        </section>

        {/* ── 5. Bottom Navigation & Support Footer ── */}
        <section
          className="no-print"
          style={{
            background: 'var(--white)',
            border: '1px solid var(--border-light)',
            borderRadius: '16px',
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '16px',
          }}
        >
          <div>
            <strong style={{ fontSize: '0.95rem', color: 'var(--text-primary)', display: 'block' }}>
              Need to register another college?
            </strong>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Your current registration data is safely saved in the platform database.
            </span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={handleRegisterAnother}
              style={{
                background: 'var(--white)',
                border: '1px solid #CBD5E1',
                color: 'var(--text-secondary)',
                borderRadius: '8px',
                padding: '9px 18px',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <FiPlus size={15} />
              <span>Register Another College</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('/events')}
              style={{
                background: 'var(--gradient-primary)',
                border: 'none',
                color: 'var(--white)',
                borderRadius: '8px',
                padding: '9px 20px',
                fontSize: '0.85rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: 'var(--shadow-sm)',
              }}
            >
              <span>Explore All Events</span>
              <FiArrowRight size={15} />
            </button>
          </div>
        </section>

        {/* ── Lookup Registration Modal ── */}
        {showLookupModal && (
          <div
            className="no-print"
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.65)',
              backdropFilter: 'blur(4px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '16px',
            }}
          >
            <div
              style={{
                background: 'var(--white)',
                borderRadius: '20px',
                padding: '32px',
                maxWidth: '480px',
                width: '100%',
                boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '12px',
                    background: '#E8EEFB',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--primary-blue)',
                    fontSize: '1.25rem',
                  }}
                >
                  <FiSearch />
                </div>
                <div>
                  <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--text-primary)' }}>
                    Find College Registration
                  </h3>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Enter Registration ID to view delegation summary
                  </div>
                </div>
              </div>

              {lookupError && (
                <div style={{ marginBottom: '14px' }}>
                  <Alert type="error" message={lookupError} onClose={() => setLookupError('')} />
                </div>
              )}

              <form onSubmit={handleLookupSubmit}>
                <div style={{ marginBottom: '20px' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-secondary)', marginBottom: '6px' }}>
                    College Registration ID:
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. CR-2026-98092"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '10px 14px',
                      borderRadius: '10px',
                      border: '1px solid var(--border-blue)',
                      fontSize: '0.95rem',
                      fontWeight: 600,
                      boxSizing: 'border-box',
                      outline: 'none',
                    }}
                    autoFocus
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLookupModal(false);
                      setLookupError('');
                    }}
                    style={{
                      background: 'var(--white)',
                      border: '1px solid #CBD5E1',
                      color: 'var(--text-secondary)',
                      borderRadius: '8px',
                      padding: '9px 18px',
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>

                  <button
                    type="submit"
                    disabled={isLookingUp}
                    style={{
                      background: 'var(--gradient-primary)',
                      border: 'none',
                      color: 'var(--white)',
                      borderRadius: '8px',
                      padding: '9px 22px',
                      fontSize: '0.88rem',
                      fontWeight: 700,
                      cursor: isLookingUp ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {isLookingUp ? <FiRefreshCw className="spin" size={14} /> : <FiSearch size={14} />}
                    <span>Lookup</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* ── Action Popup Modal ── */}
        <ActionPopup
          isOpen={popup.isOpen}
          type={popup.type}
          title={popup.title}
          message={popup.message}
          onClose={() => setPopup((prev) => ({ ...prev, isOpen: false }))}
        />
      </div>

      {/* Print Specific CSS */}
      <style>{`
        @media print {
          .no-print {
            display: none !important;
          }
          body {
            background: #ffffff !important;
            color: #000000 !important;
          }
          .registration-success-page {
            padding: 0 !important;
            background: #ffffff !important;
          }
          table {
            border: 1px solid #ccc !important;
          }
          th, td {
            border-bottom: 1px solid #ddd !important;
          }
        }
      `}</style>
    </div>
  );
};

export default CollegeRegistrationSuccess;
