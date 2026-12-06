import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  FiArrowLeft,
  FiAward,
  FiUser,
  FiUsers,
  FiCheckCircle,
  FiAlertCircle,
  FiSearch,
  FiTrash2,
  FiCheck,
  FiInfo,
  FiLoader,
  FiCalendar,
  FiMapPin,
  FiClock,
  FiDollarSign,
  FiCreditCard,
  FiMail,
} from 'react-icons/fi';
import userService from '../services/userService';
import attendanceService from '../services/attendanceService';
import { useEventConfig } from '../context/EventConfigContext';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const RATE_PER_STUDENT = 200; // Fixed rate: ₹200 per student for TECHNOVA 2K26

// Parse normal 12-hour AM/PM time (e.g. "11:00 AM", "1:30 PM") into minutes from midnight
const parseTimeToMinutes = (timeStr) => {
  if (!timeStr) return null;
  let s = String(timeStr).trim();
  if (s.includes('-')) {
    const parts = s.split('-');
    s = parts[parts.length - 1].trim();
  }
  const match = s.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return null;
  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const ampm = match[3].toUpperCase();
  if (ampm === 'PM' && hour < 12) hour += 12;
  if (ampm === 'AM' && hour === 12) hour = 0;
  return hour * 60 + minute;
};

// Check if two event times conflict (< 2 hours gap)
// Gap < 2 hours (120 mins) -> true (conflict / block)
// Gap >= 2 hours -> false (allow)
// Exactly 2 hours -> false (allow)
const areTimesConflicting = (time1, time2) => {
  const m1 = parseTimeToMinutes(time1);
  const m2 = parseTimeToMinutes(time2);
  if (m1 === null || m2 === null) return false;
  const diffMinutes = Math.abs(m1 - m2);
  return diffMinutes < 120;
};

// Format gap for display
const formatTimeGap = (time1, time2) => {
  const m1 = parseTimeToMinutes(time1);
  const m2 = parseTimeToMinutes(time2);
  if (m1 === null || m2 === null) return '';
  const diff = Math.abs(m1 - m2);
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (mins === 0) return `${hours} hr${hours !== 1 ? 's' : ''}`;
  return `${hours} hr${hours !== 1 ? 's' : ''} ${mins} min`;
};

const EventAssignment = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // 1. College delegation info
  const [collegeData, setCollegeData] = useState(() => {
    if (location.state?.collegeData) return location.state.collegeData;
    const cached = sessionStorage.getItem('college_registration_data');
    return cached ? JSON.parse(cached) : null;
  });

  // 2. Students entered in delegation (Leader + all registered students)
  const [students, setStudents] = useState(() => {
    let list = [];
    if (location.state?.students && Array.isArray(location.state.students)) {
      list = location.state.students;
    } else {
      const cachedStudents = sessionStorage.getItem('college_students_data');
      if (cachedStudents) {
        try {
          const parsed = JSON.parse(cachedStudents);
          if (Array.isArray(parsed) && parsed.length > 0) list = parsed;
        } catch (e) {}
      }
    }

    // Ensure delegation leader is included
    const cData = location.state?.collegeData || (() => {
      try {
        const cached = sessionStorage.getItem('college_registration_data');
        return cached ? JSON.parse(cached) : null;
      } catch (e) {
        return null;
      }
    })();

    if (
      cData?.leaderEmail &&
      !list.some(
        (s) =>
          s.email &&
          s.email.trim().toLowerCase() === cData.leaderEmail.trim().toLowerCase()
      )
    ) {
      list = [
        {
          studentName: cData.leaderName || 'Delegation Leader',
          email: cData.leaderEmail.trim(),
          collegeRegistrationId: cData.collegeRegistrationId,
          college: cData.collegeName,
          department: cData.departmentName,
          phone: cData.leaderPhone || '',
          rollNumber: 'Leader',
          year: 'I',
          competition: 'Unassigned',
          foodType: cData.vegCount > 0 ? 'VEG' : 'NON_VEG',
          registrationFee: 200.0,
        },
        ...list,
      ];
    }

    return list;
  });

  // 3. Available events fetched from public API
  const [events, setEvents] = useState([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const { eventName } = useEventConfig();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');

  // 4. State holding dropdown slot selections per event: { [eventId]: string[] of studentEmail }
  const [eventSlots, setEventSlots] = useState({});
  const [savingEventId, setSavingEventId] = useState(null);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [eventErrors, setEventErrors] = useState({});
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success',
    title: '',
    message: '',
  });

  const [lookupRegId, setLookupRegId] = useState('');
  const [lookupError, setLookupError] = useState('');
  const [isLookingUp, setIsLookingUp] = useState(false);

  const handleLookupCollege = async (e) => {
    e?.preventDefault();
    const id = lookupRegId.trim();
    if (!id) {
      setLookupError('Please enter a College Registration ID.');
      return;
    }
    setIsLookingUp(true);
    setLookupError('');
    try {
      const data = await userService.getRegistrationsByCollege(id);
      if (Array.isArray(data) && data.length > 0) {
        const first = data[0];
        const loadedCollege = {
          collegeRegistrationId: id,
          collegeName: first.college || 'Registered College Delegation',
          departmentName: first.department || 'General',
          leaderName: first.studentName || 'Delegation Leader',
          leaderEmail: first.email || '',
          paymentStatus: data.some((s) => s.paymentStatus === 'PAID') ? 'PAID' : 'PENDING',
        };
        setCollegeData(loadedCollege);
        sessionStorage.setItem('college_registration_data', JSON.stringify(loadedCollege));
        setStudents(data);
        sessionStorage.setItem('college_students_data', JSON.stringify(data));
      } else {
        setLookupError('No students found for this College Registration ID.');
      }
    } catch (err) {
      setLookupError('Failed to find registration with this ID. Please check and try again.');
    } finally {
      setIsLookingUp(false);
    }
  };

  // Payment states (Razorpay Test Mode)
  const [isPaid, setIsPaid] = useState(() => {
    if (collegeData?.paymentStatus === 'PAID') return true;
    return students.some((s) => s.paymentStatus === 'PAID');
  });
  const [paymentInfo, setPaymentInfo] = useState(() => ({
    orderId: collegeData?.razorpayOrderId || students.find((s) => s.razorpayOrderId)?.razorpayOrderId || '',
    paymentId: collegeData?.razorpayPaymentId || students.find((s) => s.razorpayPaymentId)?.razorpayPaymentId || '',
  }));
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [isSendingQrCodes, setIsSendingQrCodes] = useState(false);

  const handleResendQrCodes = async () => {
    const collegeRegId = collegeData?.collegeRegistrationId;
    if (!collegeRegId) {
      setAlertMsg({ type: 'error', text: 'College registration ID is missing.' });
      return;
    }
    setIsSendingQrCodes(true);
    try {
      const res = await attendanceService.sendQrEmailsForCollege(collegeRegId);
      const successMsg = `Distinct QR passes for each competition have been emailed to all participants! (${res.sentCount || 'All'} passes dispatched)`;
      setAlertMsg({
        type: 'success',
        text: successMsg,
      });
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'QR Passes Dispatched',
        message: successMsg,
      });
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || 'Failed to dispatch QR code passes via email.';
      setAlertMsg({
        type: 'error',
        text: errMsg,
      });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Email Dispatch Failed',
        message: errMsg,
      });
    } finally {
      setIsSendingQrCodes(false);
    }
  };

  // Fetch available events from backend
  useEffect(() => {
    const fetchEvents = async () => {
      setLoadingEvents(true);
      try {
        const data = await userService.getPublicEvents();
        setEvents(data || []);
      } catch (err) {
        console.error('Failed to load events', err);
        setAlertMsg({
          type: 'error',
          text: 'Unable to load event list from server. Please try refreshing.',
        });
      } finally {
        setLoadingEvents(false);
      }
    };

    fetchEvents();
  }, []);

  // Fetch students from backend if not in state or session
  useEffect(() => {
    if (students.length === 0 && collegeData?.collegeRegistrationId) {
      userService
        .getRegistrationsByCollege(collegeData.collegeRegistrationId)
        .then((data) => {
          if (Array.isArray(data) && data.length > 0) {
            let combined = data;
            if (
              collegeData?.leaderEmail &&
              !combined.some(
                (s) =>
                  s.email &&
                  s.email.trim().toLowerCase() === collegeData.leaderEmail.trim().toLowerCase()
              )
            ) {
              combined = [
                {
                  studentName: collegeData.leaderName || 'Delegation Leader',
                  email: collegeData.leaderEmail.trim(),
                  collegeRegistrationId: collegeData.collegeRegistrationId,
                  college: collegeData.collegeName,
                  department: collegeData.departmentName,
                  phone: collegeData.leaderPhone || '',
                  rollNumber: 'Leader',
                  year: 'I',
                  competition: 'Unassigned',
                  foodType: collegeData.vegCount > 0 ? 'VEG' : 'NON_VEG',
                  registrationFee: 200.0,
                },
                ...combined,
              ];
            }
            setStudents(combined);
            sessionStorage.setItem('college_students_data', JSON.stringify(combined));
          }
        })
        .catch((err) => console.error('Error fetching students by college ID', err));
    }
  }, [collegeData, students.length]);

  // Check if this college delegation was already marked as PAID
  useEffect(() => {
    if (collegeData?.collegeRegistrationId && !isPaid) {
      userService
        .getPaymentStatus(collegeData.collegeRegistrationId)
        .then((res) => {
          if (res && res.paymentStatus === 'PAID') {
            setIsPaid(true);
            setPaymentInfo({
              orderId: res.orderId || '',
              paymentId: res.paymentId || '',
              lotName: res.lotName || '',
            });
            if (res.lotName) {
              setCollegeData((prev) => ({ ...prev, lotName: res.lotName }));
              setStudents((prev) =>
                prev.map((s) => ({ ...s, lotName: res.lotName }))
              );
            }
          }
        })
        .catch(() => {});
    }
  }, [collegeData?.collegeRegistrationId, isPaid]);

  // Dynamically load Razorpay Checkout script if not already loaded
  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const existingScript = document.getElementById('razorpay-checkout-script');
      if (existingScript) {
        existingScript.onload = () => resolve(true);
        existingScript.onerror = () => resolve(false);
        return;
      }
      const script = document.createElement('script');
      script.id = 'razorpay-checkout-script';
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  // Pay Now click handler: initiates Razorpay Test Mode checkout
  const handlePayNow = async () => {
    if (!allAssigned) {
      setAlertMsg({
        type: 'error',
        text: 'Please assign all registered students to events before proceeding to payment.',
      });
      return;
    }

    if (!collegeData?.collegeRegistrationId) {
      setAlertMsg({
        type: 'error',
        text: 'No college registration session found. Please register your college first.',
      });
      return;
    }

    setIsProcessingPayment(true);
    setAlertMsg({ type: '', text: '' });

    try {
      // 1. Ensure Razorpay Checkout script is loaded
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error('Unable to load Razorpay payment SDK. Please check your internet connection.');
      }

      // 2. Create Razorpay TEST MODE order from Spring Boot backend
      const orderData = await userService.createPaymentOrder({
        collegeRegistrationId: collegeData.collegeRegistrationId,
        studentCount: participatingCount,
      });

      if (!orderData || !orderData.orderId) {
        throw new Error('Backend failed to create Razorpay test order. Please try again.');
      }

      // 3. Open Razorpay TEST MODE Checkout popup with correct amount
      const options = {
        key: orderData.keyId,
        amount: orderData.amount, // in paise (e.g. 80000 for ₹800)
        currency: orderData.currency || 'INR',
        name: eventName,
        description: `Registration for ${collegeData.collegeName} (${participatingCount} Student${participatingCount !== 1 ? 's' : ''})`,
        order_id: orderData.orderId,
        prefill: {
          name: collegeData.leaderName || '',
          email: collegeData.leaderEmail || '',
          contact: collegeData.leaderPhone || '',
        },
        theme: {
          color: '#10b981',
        },
        modal: {
          ondismiss: () => {
            setIsProcessingPayment(false);
            setAlertMsg({
              type: 'warning',
              text: 'Payment was cancelled. You can click "Pay Now" again whenever you are ready.',
            });
          },
        },
        handler: async (response) => {
          try {
            // 5 & 6. Send payment details to backend for signature verification
            const verifyRes = await userService.verifyPayment({
              collegeRegistrationId: collegeData.collegeRegistrationId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });

            if (verifyRes && verifyRes.success) {
              // 7 & 8. Mark college registration as PAID & save IDs
              setIsPaid(true);
              setPaymentInfo({
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                lotName: verifyRes.lotName || '',
              });

              const updatedCollegeData = {
                ...collegeData,
                paymentStatus: 'PAID',
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                lotName: verifyRes.lotName || collegeData.lotName || '',
              };
              setCollegeData(updatedCollegeData);
              sessionStorage.setItem('college_registration_data', JSON.stringify(updatedCollegeData));
              // Persist to localStorage so the after-registration page shows when visiting the website
              localStorage.setItem('registered_college_id', updatedCollegeData.collegeRegistrationId);
              localStorage.setItem('registered_college_data', JSON.stringify(updatedCollegeData));

              setStudents((prev) =>
                prev.map((s) => ({
                  ...s,
                  paymentStatus: 'PAID',
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  lotName: verifyRes.lotName || s.lotName || '',
                }))
              );

              // 9. Show successful payment message and redirect to Registration Success page
              const lotNote = verifyRes.lotName ? ` Assigned Lot Name: "${verifyRes.lotName}".` : '';
              setAlertMsg({
                type: 'success',
                text: `${verifyRes.message || `Payment of ₹${totalFee.toLocaleString('en-IN')} verified successfully!`}${lotNote} Redirecting to your college registration summary and team passes...`,
              });

              setTimeout(() => {
                navigate('/registration-success', {
                  state: {
                    collegeRegistrationId: updatedCollegeData.collegeRegistrationId,
                    collegeData: updatedCollegeData,
                    lotName: verifyRes.lotName || collegeData.lotName || '',
                    justCompleted: true,
                  },
                });
              }, 1200);
            } else {
              setAlertMsg({
                type: 'error',
                text: verifyRes?.message || 'Payment signature verification failed. Please try again.',
              });
            }
          } catch (verifyErr) {
            console.error('Payment verification failed', verifyErr);
            setAlertMsg({
              type: 'error',
              text: verifyErr.response?.data?.message || verifyErr.message || 'Payment verification failed on the server.',
            });
          } finally {
            setIsProcessingPayment(false);
          }
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', (failResponse) => {
        console.error('Razorpay payment failed:', failResponse);
        setIsProcessingPayment(false);
        const reason = failResponse.error?.description || 'Payment was declined or failed. Please try again.';
        setAlertMsg({
          type: 'error',
          text: `Payment Failed: ${reason}`,
        });
      });

      rzp.open();
    } catch (err) {
      console.error('Error initiating Razorpay checkout:', err);
      setIsProcessingPayment(false);
      setAlertMsg({
        type: 'error',
        text: err.response?.data?.message || err.message || 'Unable to initiate Razorpay payment checkout.',
      });
    }
  };

  // Helper: Get all other events a student is assigned to (from saved state or current slots)
  const getAssignedEventsForStudent = (studentEmail, excludeEventId = null) => {
    if (!studentEmail) return [];
    const assignedList = [];
    const cleanEmail = studentEmail.trim().toLowerCase();

    // 1. From saved students state
    const st = students.find((s) => s.email && s.email.trim().toLowerCase() === cleanEmail);
    if (st && st.competition && st.competition !== 'Unassigned') {
      const compNames = st.competition.split(',').map((c) => c.trim().toLowerCase());
      events.forEach((otherEv) => {
        if (
          (!excludeEventId || String(otherEv.id) !== String(excludeEventId)) &&
          compNames.includes(otherEv.name.toLowerCase())
        ) {
          if (!assignedList.some((a) => a.id === otherEv.id)) {
            assignedList.push(otherEv);
          }
        }
      });
    }

    // 2. Also from currently active eventSlots
    Object.keys(eventSlots).forEach((otherId) => {
      if (!excludeEventId || String(otherId) !== String(excludeEventId)) {
        const slots = eventSlots[otherId] || [];
        if (slots.some((em) => em && em.trim().toLowerCase() === cleanEmail)) {
          const otherEv = events.find((e) => String(e.id) === String(otherId));
          if (otherEv && !assignedList.some((a) => a.id === otherEv.id)) {
            assignedList.push(otherEv);
          }
        }
      }
    });

    return assignedList;
  };

  // Helper: Check if assigning student to targetEvent causes a < 2 hour time conflict
  const findTimeConflict = (studentEmail, targetEvent) => {
    if (!studentEmail || !targetEvent) return null;
    const targetTime = targetEvent.time || targetEvent.eventDate;
    if (!targetTime) return null;

    const otherEvents = getAssignedEventsForStudent(studentEmail, targetEvent.id);
    for (const otherEv of otherEvents) {
      const otherTime = otherEv.time || otherEv.eventDate;
      if (otherTime && areTimesConflicting(targetTime, otherTime)) {
        return {
          conflictingEvent: otherEv,
          targetTime,
          otherTime,
          gapStr: formatTimeGap(targetTime, otherTime),
        };
      }
    }
    return null;
  };

  // Initialize event slots from existing students' competition assignments
  useEffect(() => {
    if (events.length === 0) return;

    setEventSlots((prev) => {
      const nextSlots = { ...prev };
      events.forEach((ev) => {
        const requiredCount =
          ev.maxParticipants && ev.maxParticipants > 0 ? ev.maxParticipants : 1;
        
        // Find existing assigned students for this event (support comma-separated competitions)
        const assignedForEvent = students.filter((s) => {
          if (!s.competition || s.competition === 'Unassigned') return false;
          const comps = s.competition.split(',').map((c) => c.trim().toLowerCase());
          return comps.includes(ev.name.toLowerCase());
        });

        if (!nextSlots[ev.id]) {
          const initial = Array(requiredCount).fill('');
          assignedForEvent.forEach((s, idx) => {
            if (idx < requiredCount) {
              initial[idx] = s.email;
            }
          });
          nextSlots[ev.id] = initial;
        } else if (nextSlots[ev.id].length !== requiredCount) {
          // Adjust length if changed
          const resized = Array(requiredCount).fill('');
          for (let i = 0; i < requiredCount; i++) {
            resized[i] = nextSlots[ev.id][i] || '';
          }
          nextSlots[ev.id] = resized;
        }
      });
      return nextSlots;
    });
  }, [events, students]);

  // Handle change in a specific event slot dropdown
  const handleSlotChange = (eventId, slotIndex, studentEmail) => {
    setEventSlots((prev) => {
      const current = prev[eventId] ? [...prev[eventId]] : [];
      current[slotIndex] = studentEmail;
      return { ...prev, [eventId]: current };
    });

    if (!studentEmail) {
      if (eventErrors[eventId]) {
        setEventErrors((prev) => {
          const updated = { ...prev };
          delete updated[eventId];
          return updated;
        });
      }
      return;
    }

    const currentEv = events.find((e) => String(e.id) === String(eventId));
    if (currentEv) {
      const conflict = findTimeConflict(studentEmail, currentEv);
      if (conflict) {
        const st = students.find((s) => s.email && s.email.toLowerCase() === studentEmail.toLowerCase());
        const stName = st ? (st.studentName || st.name) : studentEmail;
        const msg = `Student "${stName}" cannot be assigned to both "${conflict.conflictingEvent.name}" (${conflict.otherTime}) and "${currentEv.name}" (${conflict.targetTime}) — the gap between events is ${conflict.gapStr} (must be at least 2 hours).`;
        setEventErrors((prev) => ({ ...prev, [eventId]: msg }));
        setAlertMsg({ type: 'error', text: msg });
        return;
      }
    }

    // Clear any error for this event
    if (eventErrors[eventId]) {
      setEventErrors((prev) => {
        const updated = { ...prev };
        delete updated[eventId];
        return updated;
      });
    }
  };

  // Validate and save assignments for a single event
  const handleSaveEvent = async (ev) => {
    const eventId = ev.id;
    const eventName = ev.name;
    const requiredCount =
      ev.maxParticipants && ev.maxParticipants > 0 ? ev.maxParticipants : 1;
    const currentSlots = eventSlots[eventId] || [];

    setAlertMsg({ type: '', text: '' });

    // 1. Check if delegation has enough students
    if (students.length < requiredCount) {
      const msg = `Your college delegation has registered ${students.length} student(s), but "${eventName}" requires exactly ${requiredCount} students. Please add more students in Student Registration.`;
      setEventErrors((prev) => ({ ...prev, [eventId]: msg }));
      setAlertMsg({ type: 'error', text: msg });
      return;
    }

    // 2. Must be filled before saving
    for (let i = 0; i < requiredCount; i++) {
      if (!currentSlots[i] || currentSlots[i].trim() === '') {
        const msg = `Please select a student for Student ${i + 1}. All ${requiredCount} dropdowns must be filled before saving "${eventName}".`;
        setEventErrors((prev) => ({ ...prev, [eventId]: msg }));
        setAlertMsg({ type: 'error', text: msg });
        return;
      }
    }

    // 3. Must not allow the same student to be selected twice for the same event
    const uniqueEmails = new Set(currentSlots.map((e) => e.trim().toLowerCase()));
    if (uniqueEmails.size !== requiredCount) {
      const msg = `The same student cannot be selected twice for "${eventName}". Each of the ${requiredCount} dropdowns must have a unique student.`;
      setEventErrors((prev) => ({ ...prev, [eventId]: msg }));
      setAlertMsg({ type: 'error', text: msg });
      return;
    }

    // 4. Validate time gap: Same student can participate in multiple events ONLY IF gap >= 2 hours
    for (let i = 0; i < requiredCount; i++) {
      const email = currentSlots[i];
      const conflict = findTimeConflict(email, ev);
      if (conflict) {
        const st = students.find((s) => s.email && s.email.toLowerCase() === email.toLowerCase());
        const stName = st ? (st.studentName || st.name) : email;
        const msg = `Student "${stName}" cannot participate in both "${conflict.conflictingEvent.name}" (${conflict.otherTime}) and "${eventName}" (${conflict.targetTime}) — the gap between events is ${conflict.gapStr} (must be at least 2 hours).`;
        setEventErrors((prev) => ({ ...prev, [eventId]: msg }));
        setAlertMsg({ type: 'error', text: msg });
        return;
      }
    }

    // Clear errors
    setEventErrors((prev) => {
      const copy = { ...prev };
      delete copy[eventId];
      return copy;
    });

    setSavingEventId(eventId);

    try {
      // Selected students for this event: add eventName to their competitions
      const selectedStudents = students.filter((s) =>
        currentSlots.some((email) => email.toLowerCase() === s.email.toLowerCase())
      );

      // Students previously assigned to eventName who are no longer in currentSlots
      const unassignedStudents = students.filter((s) => {
        if (!s.competition || s.competition === 'Unassigned') return false;
        const comps = s.competition.split(',').map((c) => c.trim().toLowerCase());
        return comps.includes(eventName.toLowerCase()) &&
          !currentSlots.some((email) => email.toLowerCase() === s.email.toLowerCase());
      });

      const payload = [
        ...selectedStudents.map((s) => {
          const existingComps = (s.competition && s.competition !== 'Unassigned')
            ? s.competition.split(',').map((c) => c.trim()).filter((c) => c && c.toLowerCase() !== 'unassigned' && c.toLowerCase() !== eventName.toLowerCase())
            : [];
          existingComps.push(eventName);
          return {
            id: s.id,
            email: s.email,
            collegeRegistrationId: collegeData?.collegeRegistrationId,
            competition: existingComps.join(', '),
            registrationFee: RATE_PER_STUDENT,
          };
        }),
        ...unassignedStudents.map((s) => {
          const remainingComps = (s.competition && s.competition !== 'Unassigned')
            ? s.competition.split(',').map((c) => c.trim()).filter((c) => c && c.toLowerCase() !== 'unassigned' && c.toLowerCase() !== eventName.toLowerCase())
            : [];
          return {
            id: s.id,
            email: s.email,
            collegeRegistrationId: collegeData?.collegeRegistrationId,
            competition: remainingComps.length > 0 ? remainingComps.join(', ') : 'Unassigned',
            registrationFee: RATE_PER_STUDENT,
          };
        }),
      ];

      const updatedResults = await userService.updateEventAssignments(payload);

      // Update local students state
      const updatedStudents = students.map((s) => {
        const match = updatedResults.find(
          (u) =>
            (u.id && s.id && String(u.id) === String(s.id)) ||
            (u.email && s.email && u.email.toLowerCase() === s.email.toLowerCase())
        );
        return match ? { ...s, competition: match.competition } : s;
      });

      setStudents(updatedStudents);
      sessionStorage.setItem('college_students_data', JSON.stringify(updatedStudents));

      const successText = `Successfully assigned all ${requiredCount} students to "${eventName}"!`;
      setAlertMsg({
        type: 'success',
        text: successText,
      });
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'Assignment Saved',
        message: successText,
      });
    } catch (err) {
      console.error('Error saving assignments:', err);
      const errMsg =
        err.response?.data?.message || err.message || 'Failed to save event assignments.';
      setEventErrors((prev) => ({ ...prev, [eventId]: errMsg }));
      setAlertMsg({ type: 'error', text: errMsg });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Assignment Failed',
        message: errMsg,
      });
    } finally {
      setSavingEventId(null);
    }
  };

  // Clear assignments for an event
  const handleClearEvent = async (ev) => {
    const eventId = ev.id;
    const eventName = ev.name;
    const requiredCount =
      ev.maxParticipants && ev.maxParticipants > 0 ? ev.maxParticipants : 1;

    setSavingEventId(eventId);
    try {
      const assignedStudents = students.filter((s) => {
        if (!s.competition || s.competition === 'Unassigned') return false;
        const comps = s.competition.split(',').map((c) => c.trim().toLowerCase());
        return comps.includes(eventName.toLowerCase());
      });

      if (assignedStudents.length > 0) {
        const payload = assignedStudents.map((s) => {
          const remainingComps = s.competition
            .split(',')
            .map((c) => c.trim())
            .filter((c) => c && c.toLowerCase() !== 'unassigned' && c.toLowerCase() !== eventName.toLowerCase());

          return {
            id: s.id,
            email: s.email,
            collegeRegistrationId: collegeData?.collegeRegistrationId,
            competition: remainingComps.length > 0 ? remainingComps.join(', ') : 'Unassigned',
            registrationFee: RATE_PER_STUDENT,
          };
        });

        const updatedResults = await userService.updateEventAssignments(payload);

        const updatedStudents = students.map((s) => {
          const match = updatedResults.find(
            (u) =>
              (u.id && s.id && String(u.id) === String(s.id)) ||
              (u.email && s.email && u.email.toLowerCase() === s.email.toLowerCase())
          );
          return match ? { ...s, competition: match.competition } : s;
        });

        setStudents(updatedStudents);
        sessionStorage.setItem('college_students_data', JSON.stringify(updatedStudents));
      }

      setEventSlots((prev) => ({
        ...prev,
        [eventId]: Array(requiredCount).fill(''),
      }));

      const clearMsg = `Cleared assignments for "${eventName}".`;
      setAlertMsg({
        type: 'info',
        text: clearMsg,
      });
      setPopup({
        isOpen: true,
        type: 'info',
        title: 'Assignments Cleared',
        message: clearMsg,
      });
    } catch (err) {
      console.error('Error clearing assignments:', err);
      const errMsg = err.response?.data?.message || 'Failed to clear assignments.';
      setAlertMsg({
        type: 'error',
        text: errMsg,
      });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Clear Failed',
        message: errMsg,
      });
    } finally {
      setSavingEventId(null);
    }
  };

  // Filter events
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const matchesSearch =
        !searchQuery.trim() ||
        ev.name?.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        ev.category?.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
        ev.venue?.toLowerCase().includes(searchQuery.trim().toLowerCase());

      const matchesCat =
        selectedCategory === 'ALL' ||
        ev.category?.toUpperCase() === selectedCategory.toUpperCase();

      return matchesSearch && matchesCat;
    });
  }, [events, searchQuery, selectedCategory]);

  // Categories list
  const categories = useMemo(() => {
    const set = new Set();
    events.forEach((ev) => {
      if (ev.category) set.add(ev.category.toUpperCase());
    });
    return ['ALL', ...Array.from(set)];
  }, [events]);

  // Assigned student count stats (all participants, including delegation leader)
  const assignedStudentsList = useMemo(() => {
    return students.filter(
      (s) => s.competition && s.competition.trim() !== '' && s.competition !== 'Unassigned'
    );
  }, [students]);

  const assignedCount = assignedStudentsList.length;
  const totalStudentsCount = students.length;
  const allAssigned = totalStudentsCount > 0 && assignedCount >= totalStudentsCount;

  // Total payment = Number of participating students × ₹200 (flat fee for entire registration, not multiplied by events)
  const participatingCount = allAssigned ? totalStudentsCount : assignedCount;
  const totalFee = participatingCount * RATE_PER_STUDENT;

  // If no collegeData exists, render an elegant session finder / registration launcher
  if (!collegeData) {
    return (
      <div
        style={{
          minHeight: '100vh',
          background: 'var(--bg-canvas, #F4F7FC)',
          color: 'var(--text-primary, #0F172A)',
          padding: '40px 20px',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            background: 'var(--white, #FFFFFF)',
            border: '1px solid var(--border-light, #E2E8F0)',
            borderRadius: '24px',
            padding: '44px 38px',
            maxWidth: '540px',
            width: '100%',
            textAlign: 'center',
            boxShadow: '0 12px 36px rgba(27, 84, 181, 0.08)',
          }}
        >
          <div
            style={{
              width: '76px',
              height: '76px',
              borderRadius: '50%',
              background: '#EFF6FF',
              border: '4px solid #DBEAFE',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 22px auto',
              color: 'var(--primary-blue, #1B54B5)',
              boxShadow: '0 4px 14px rgba(27, 84, 181, 0.15)',
            }}
          >
            <FiAward size={38} />
          </div>

          <h2
            style={{
              fontSize: '1.5rem',
              fontWeight: 800,
              color: 'var(--text-primary, #0F172A)',
              marginBottom: '10px',
            }}
          >
            Event Assignment & Delegation
          </h2>

          <p
            style={{
              color: 'var(--text-secondary, #475569)',
              fontSize: '0.94rem',
              lineHeight: 1.6,
              marginBottom: '26px',
            }}
          >
            To assign students to competitions and generate registration passes, please begin by creating a college delegation or load your existing delegation ID.
          </p>

          {lookupError && (
            <div
              style={{
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B91C1C',
                padding: '10px 14px',
                borderRadius: '10px',
                fontSize: '0.85rem',
                marginBottom: '18px',
                textAlign: 'left',
                fontWeight: 600,
              }}
            >
              {lookupError}
            </div>
          )}

          {/* Quick Lookup Box */}
          <form
            onSubmit={handleLookupCollege}
            style={{
              background: '#F8FAFD',
              border: '1px solid #CBD5E1',
              borderRadius: '16px',
              padding: '18px',
              marginBottom: '24px',
              textAlign: 'left',
            }}
          >
            <label
              htmlFor="lookup-reg-id"
              style={{
                display: 'block',
                fontSize: '0.82rem',
                fontWeight: 700,
                color: 'var(--text-primary, #0F172A)',
                marginBottom: '8px',
              }}
            >
              Already Registered? Enter College Registration ID:
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                id="lookup-reg-id"
                type="text"
                placeholder="e.g. CR-2026-XXXX"
                value={lookupRegId}
                onChange={(e) => {
                  setLookupRegId(e.target.value);
                  setLookupError('');
                }}
                style={{
                  flex: 1,
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1.5px solid #CBD5E1',
                  background: '#FFFFFF',
                  color: '#0F172A',
                  fontSize: '0.9rem',
                  outline: 'none',
                  fontWeight: 600,
                }}
              />
              <button
                type="submit"
                disabled={isLookingUp}
                style={{
                  background: 'var(--primary-blue, #1B54B5)',
                  border: 'none',
                  color: '#FFFFFF',
                  padding: '10px 18px',
                  borderRadius: '10px',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  cursor: isLookingUp ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  whiteSpace: 'nowrap',
                }}
              >
                {isLookingUp ? <FiLoader className="spin" size={15} /> : 'Load Delegation'}
              </button>
            </div>
          </form>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <button
              onClick={() => navigate('/college-registration')}
              style={{
                background: 'linear-gradient(135deg, #1B54B5, #3B82F6)',
                border: 'none',
                color: '#fff',
                padding: '13px 24px',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '0.95rem',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                boxShadow: '0 4px 14px rgba(27, 84, 181, 0.25)',
              }}
            >
              <span>Start New College Registration</span>
            </button>

            <button
              onClick={() => navigate('/student-registration')}
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                color: '#475569',
                padding: '11px 20px',
                borderRadius: '12px',
                fontWeight: 600,
                fontSize: '0.9rem',
                cursor: 'pointer',
              }}
            >
              Go to Student Registration
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--bg-canvas)',
        color: 'var(--text-primary)',
        padding: '28px 24px 60px 24px',
      }}
    >
      <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
        {/* Top Header & Navigation */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '14px',
            marginBottom: '24px',
          }}
        >
          <button
            onClick={() => navigate('/student-registration')}
            style={{
              background: 'var(--white)',
              border: '1px solid var(--border-blue)',
              color: 'var(--primary-blue)',
              borderRadius: 'var(--radius-md)',
              padding: '9px 18px',
              fontSize: '0.88rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: 'var(--shadow-xs)',
              transition: 'all var(--transition-fast)',
            }}
          >
            <FiArrowLeft />
            <span>Back to Student Registration</span>
          </button>

          {/* Stepper pills */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '0.84rem',
              fontWeight: 600,
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>1. College Info</span>
            <span style={{ color: 'var(--text-muted)' }}>&rarr;</span>
            <span style={{ color: 'var(--text-muted)' }}>2. Students ({totalStudentsCount})</span>
            <span style={{ color: 'var(--text-muted)' }}>&rarr;</span>
            <span
              style={{
                color: 'var(--primary-blue)',
                fontWeight: 800,
                background: '#E8EEFB',
                border: '1px solid var(--border-blue)',
                padding: '4px 14px',
                borderRadius: '9999px',
              }}
            >
              3. Event Assignment
            </span>
          </div>
        </div>

        {alertMsg.text && (
          <div style={{ marginBottom: '20px' }}>
            <Alert
              type={alertMsg.type}
              message={alertMsg.text}
              onClose={() => setAlertMsg({ type: '', text: '' })}
            />
          </div>
        )}

        {/* College Delegation Header Card */}
        <div
          style={{
            background: 'var(--white)',
            border: '1px solid var(--border-light)',
            borderRadius: 'var(--radius-xl)',
            padding: '24px 28px',
            marginBottom: '24px',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '20px',
            justifyContent: 'space-between',
            alignItems: 'center',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '10px',
                marginBottom: '4px',
              }}
            >
              <span
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--primary-blue)',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.5px',
                }}
              >
                College Registration ID
              </span>
              <span
                style={{
                  fontSize: '0.82rem',
                  background: '#E8EEFB',
                  border: '1px solid var(--border-blue)',
                  color: 'var(--primary-blue)',
                  padding: '2px 10px',
                  borderRadius: '12px',
                  fontWeight: 800,
                  letterSpacing: '0.5px',
                }}
              >
                {collegeData.collegeRegistrationId || 'CR-2026-PENDING'}
              </span>
            </div>
            <h1
              style={{
                fontSize: '1.5rem',
                fontWeight: 800,
                margin: '2px 0 4px 0',
                color: 'var(--text-primary)',
              }}
            >
              {collegeData.collegeName}
            </h1>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', margin: 0 }}>
              Department: <strong style={{ color: 'var(--text-primary)' }}>{collegeData.departmentName}</strong> &bull; Leader: <strong style={{ color: 'var(--text-primary)' }}>{collegeData.leaderName}</strong> ({collegeData.leaderEmail})
            </p>
          </div>

          <div style={{ display: 'flex', gap: '16px' }}>
            <div
              style={{
                background: '#F8FAFD',
                border: '1px solid #CBD5E1',
                borderRadius: 'var(--radius-md)',
                padding: '10px 22px',
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--text-primary)' }}>
                {totalStudentsCount}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>Registered Students</div>
            </div>

            <div
              style={{
                background: allAssigned ? '#ECFDF5' : '#E8EEFB',
                border: `1px solid ${allAssigned ? '#A7F3D0' : 'var(--border-blue)'}`,
                borderRadius: 'var(--radius-md)',
                padding: '10px 22px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  fontSize: '1.5rem',
                  fontWeight: 900,
                  color: allAssigned ? '#059669' : 'var(--primary-blue)',
                }}
              >
                {assignedCount} / {totalStudentsCount}
              </div>
              <div
                style={{
                  fontSize: '0.75rem',
                  color: allAssigned ? '#059669' : 'var(--primary-blue)',
                  fontWeight: 700,
                }}
              >
                {allAssigned ? 'All Assigned' : 'Students Assigned'}
              </div>
            </div>
          </div>
        </div>

        {/* Section Instructions Banner */}
        <div
          style={{
            background: '#E8EEFB',
            border: '1px solid var(--border-blue)',
            borderRadius: 'var(--radius-lg)',
            padding: '16px 20px',
            marginBottom: '24px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
          }}
        >
          <FiInfo size={22} color="var(--primary-blue)" style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '0.88rem', color: 'var(--text-primary)', lineHeight: '1.5' }}>
            <strong style={{ color: 'var(--primary-blue)' }}>Delegation Assignment:</strong> Both the <strong>Leader</strong> and all registered students can be assigned to events. Each event requires exactly <strong>maxParticipants</strong> students. The same participant <strong>can join multiple events</strong> provided the time gap between their event times is <strong>&ge; 2 hours</strong> (events with a gap &lt; 2 hours are automatically blocked).
          </div>
        </div>

        {/* Search & Filter Controls */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '14px',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '22px',
          }}
        >
          <div style={{ position: 'relative', flex: '1', minWidth: '280px', maxWidth: '420px' }}>
            <FiSearch
              style={{
                position: 'absolute',
                left: '14px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: '#64748B',
              }}
            />
            <input
              type="text"
              placeholder="Search events by name, venue, or category..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 14px 10px 40px',
                background: '#FFFFFF',
                border: '1.5px solid #CBD5E1',
                borderRadius: '10px',
                fontSize: '0.9rem',
                color: '#0F172A',
                outline: 'none',
                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                boxSizing: 'border-box',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  background:
                    selectedCategory === cat
                      ? 'var(--gradient-primary)'
                      : 'var(--white)',
                  border:
                    selectedCategory === cat
                      ? 'none'
                      : '1px solid #CBD5E1',
                  color: selectedCategory === cat ? '#ffffff' : 'var(--text-secondary)',
                  padding: '8px 16px',
                  borderRadius: 'var(--radius-md)',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s',
                  boxShadow: selectedCategory === cat ? '0 3px 10px rgba(27, 84, 181, 0.25)' : 'none',
                }}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* ── EVENTS LIST WITH REQUIRED maxParticipants DROPDOWNS ── */}
        {loadingEvents ? (
          <div style={{ textAlign: 'center', padding: '60px 0', color: '#94a3b8' }}>
            <FiLoader className="spin" size={32} />
            <div style={{ marginTop: '12px', fontSize: '0.95rem' }}>Loading events...</div>
          </div>
        ) : filteredEvents.length === 0 ? (
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '16px',
              padding: '48px 24px',
              textAlign: 'center',
              color: '#64748B',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            <FiSearch size={36} style={{ color: '#94A3B8', marginBottom: '12px' }} />
            <h3 style={{ color: '#0F172A', margin: '0 0 6px 0', fontSize: '1.1rem' }}>No events found</h3>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>Try adjusting your search query or category filter.</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
            {filteredEvents.map((ev) => {
              const eventId = ev.id;
              const requiredCount =
                ev.maxParticipants && ev.maxParticipants > 0 ? ev.maxParticipants : 1;
              const currentSlots = eventSlots[eventId] || Array(requiredCount).fill('');
              const isSaving = savingEventId === eventId;
              const hasError = eventErrors[eventId];

              // Count filled slots
              const filledSlots = currentSlots.filter((v) => v && v.trim() !== '');
              const isFullyFilled = filledSlots.length === requiredCount;

              // Check if any duplicate students in current slots
              const chosenEmails = currentSlots.filter((v) => v && v.trim() !== '');
              const hasDuplicateSelection =
                new Set(chosenEmails.map((e) => e.toLowerCase())).size !== chosenEmails.length;

              // Check if current delegation has fewer students than required
              const hasFewerStudentsThanRequired = totalStudentsCount < requiredCount;

              return (
                <div
                  key={eventId}
                  id={`event-card-${eventId}`}
                  style={{
                    background: 'var(--white)',
                    border: hasError
                      ? '1.5px solid #EF4444'
                      : isFullyFilled
                      ? '2px solid #059669'
                      : '1px solid var(--border-light, #E2E8F0)',
                    borderRadius: 'var(--radius-xl)',
                    padding: '24px',
                    boxShadow: isFullyFilled
                      ? '0 4px 16px rgba(5, 150, 105, 0.12)'
                      : 'var(--shadow-sm)',
                    transition: 'border 0.2s, box-shadow 0.2s',
                  }}
                >
                  {/* Event Header */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '14px',
                      marginBottom: '16px',
                      paddingBottom: '16px',
                      borderBottom: '1px solid var(--border-light, #E2E8F0)',
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                        <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: 'var(--text-primary, #0F172A)' }}>
                          {ev.name}
                        </h2>
                        {ev.category && (
                          <span
                            style={{
                              fontSize: '0.74rem',
                              background: '#E8EEFB',
                              color: 'var(--primary-blue, #1B54B5)',
                              border: '1px solid var(--border-blue, #BFDBFE)',
                              borderRadius: '6px',
                              padding: '2px 8px',
                              fontWeight: 700,
                            }}
                          >
                            {ev.category}
                          </span>
                        )}
                        <span
                          style={{
                            fontSize: '0.76rem',
                            background: '#F3E8FF',
                            color: '#7E22CE',
                            border: '1px solid #D8B4FE',
                            borderRadius: '12px',
                            padding: '3px 10px',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <FiUsers size={12} />
                          Required: {requiredCount} Students / College
                        </span>
                      </div>

                      {ev.description && (
                        <p style={{ fontSize: '0.86rem', color: '#475569', margin: '6px 0 8px 0', lineHeight: 1.45 }}>
                          {ev.description}
                        </p>
                      )}

                      <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', fontSize: '0.8rem', color: '#334155' }}>
                        {ev.venue && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <FiMapPin size={13} color="var(--primary-blue, #1B54B5)" /> {ev.venue}
                          </span>
                        )}
                        {(ev.time || ev.eventDate) && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <FiClock size={13} color="var(--primary-blue, #1B54B5)" /> {ev.time || ev.eventDate}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Progress Indicator badge */}
                    <div style={{ textAlign: 'right' }}>
                      <span
                        style={{
                          fontSize: '0.8rem',
                          background: isFullyFilled
                            ? '#ECFDF5'
                            : '#F8FAFC',
                          color: isFullyFilled ? '#047857' : '#475569',
                          border: `1px solid ${isFullyFilled ? '#A7F3D0' : '#CBD5E1'}`,
                          padding: '5px 14px',
                          borderRadius: '14px',
                          fontWeight: 700,
                        }}
                      >
                        {filledSlots.length} / {requiredCount} Students Selected
                      </span>
                    </div>
                  </div>

                  {/* Warning if delegation has fewer students than maxParticipants */}
                  {hasFewerStudentsThanRequired && (
                    <div
                      style={{
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        borderRadius: '10px',
                        padding: '10px 14px',
                        marginBottom: '16px',
                        color: '#B91C1C',
                        fontSize: '0.84rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        fontWeight: 600,
                      }}
                    >
                      <FiAlertCircle size={16} />
                      <span>
                        Your delegation only has {totalStudentsCount} registered student(s), but this event requires {requiredCount} students.
                      </span>
                    </div>
                  )}

                  {/* Inline Error Message if any */}
                  {hasError && (
                    <div
                      style={{
                        background: '#FEF2F2',
                        border: '1px solid #FCA5A5',
                        borderRadius: '10px',
                        padding: '10px 14px',
                        marginBottom: '16px',
                        color: '#B91C1C',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                      }}
                    >
                      {eventErrors[eventId]}
                    </div>
                  )}

                  {/* ── DROPDOWNS: Exactly requiredCount student dropdowns ── */}
                  <div style={{ marginBottom: '20px' }}>
                    <div
                      style={{
                        fontSize: '0.84rem',
                        fontWeight: 700,
                        color: 'var(--text-primary, #0F172A)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        marginBottom: '12px',
                      }}
                    >
                      Select {requiredCount} Students for {ev.name}:
                    </div>

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
                        gap: '14px',
                      }}
                    >
                      {Array.from({ length: requiredCount }, (_, slotIdx) => {
                        const selectedVal = currentSlots[slotIdx] || '';

                        return (
                          <div
                            key={slotIdx}
                            style={{
                              background: selectedVal ? '#F0F9FF' : '#F8FAFC',
                              border: selectedVal
                                ? '1.5px solid #0284C7'
                                : '1px solid #CBD5E1',
                              borderRadius: '12px',
                              padding: '12px 14px',
                              transition: 'all 0.15s ease',
                            }}
                          >
                            <label
                              htmlFor={`dropdown-${eventId}-${slotIdx}`}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.82rem',
                                fontWeight: 700,
                                color: '#0F172A',
                                marginBottom: '6px',
                              }}
                            >
                              <span>Student {slotIdx + 1} *</span>
                              {selectedVal && (
                                <span
                                  style={{
                                    color: '#047857',
                                    background: '#ECFDF5',
                                    border: '1px solid #A7F3D0',
                                    padding: '1px 7px',
                                    borderRadius: '8px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '3px',
                                    fontSize: '0.74rem',
                                    fontWeight: 700,
                                  }}
                                >
                                  <FiCheck size={12} /> Selected
                                </span>
                              )}
                            </label>

                            <select
                              id={`dropdown-${eventId}-${slotIdx}`}
                              value={selectedVal}
                              onChange={(e) => handleSlotChange(eventId, slotIdx, e.target.value)}
                              style={{
                                width: '100%',
                                background: '#FFFFFF',
                                border: selectedVal ? '1.5px solid #0284C7' : '1.5px solid #CBD5E1',
                                borderRadius: '8px',
                                padding: '10px 12px',
                                color: '#0F172A',
                                fontSize: '0.88rem',
                                fontWeight: 600,
                                outline: 'none',
                                cursor: 'pointer',
                                boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                              }}
                            >
                              <option value="">-- Choose Participant {slotIdx + 1} --</option>
                              {students.map((st, sIdx) => {
                                const stName = st.studentName || st.name;
                                const isLeader =
                                  st.rollNumber === 'Leader' ||
                                  (collegeData?.leaderEmail &&
                                    st.email &&
                                    st.email.trim().toLowerCase() === collegeData.leaderEmail.trim().toLowerCase());
                                const isSelectedInAnotherSlot = currentSlots.some(
                                  (otherEmail, otherIdx) =>
                                    otherIdx !== slotIdx &&
                                    otherEmail &&
                                    otherEmail.toLowerCase() === st.email.toLowerCase()
                                );

                                const conflict = findTimeConflict(st.email, ev);
                                let labelSuffix = '';
                                let isDisabled = isSelectedInAnotherSlot;

                                if (isSelectedInAnotherSlot) {
                                  labelSuffix = ' (Already selected in this event)';
                                } else if (conflict) {
                                  labelSuffix = ` [BLOCKED: Conflict with ${conflict.conflictingEvent.name} (${conflict.otherTime}) — gap ${conflict.gapStr} < 2h]`;
                                  isDisabled = true;
                                } else {
                                  const otherEvs = getAssignedEventsForStudent(st.email, ev.id);
                                  if (otherEvs.length > 0) {
                                    const otherNames = otherEvs.map((o) => o.name).join(', ');
                                    labelSuffix = ` [Also in ${otherNames} — gap >= 2h OK]`;
                                  }
                                }

                                return (
                                  <option
                                    key={sIdx}
                                    value={st.email}
                                    disabled={isDisabled}
                                  >
                                    {isLeader ? '★ [Leader] ' : ''}{stName} ({st.email}) {st.rollNumber && st.rollNumber !== 'Leader' ? `[${st.rollNumber}]` : ''}
                                    {labelSuffix}
                                  </option>
                                );
                              })}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Actions for this event */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '12px',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', color: '#64748B' }}>
                      {hasDuplicateSelection ? (
                        <span style={{ color: '#DC2626', fontWeight: 600 }}>
                          ⚠️ Duplicate student selected for this event. Please select distinct students.
                        </span>
                      ) : !isFullyFilled ? (
                        <span>Fill all {requiredCount} student slots to save.</span>
                      ) : (
                        <span style={{ color: '#047857', fontWeight: 700 }}>
                          ✓ Ready to save {requiredCount} student assignments for this event.
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', gap: '10px' }}>
                      {filledSlots.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleClearEvent(ev)}
                          disabled={isSaving}
                          style={{
                            background: '#FFFFFF',
                            border: '1px solid #CBD5E1',
                            color: '#475569',
                            borderRadius: '8px',
                            padding: '9px 16px',
                            fontSize: '0.84rem',
                            fontWeight: 600,
                            cursor: isSaving ? 'not-allowed' : 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            transition: 'all 0.15s ease',
                          }}
                        >
                          <FiTrash2 size={14} />
                          <span>Clear</span>
                        </button>
                      )}

                      <button
                        type="button"
                        id={`save-event-btn-${eventId}`}
                        onClick={() => handleSaveEvent(ev)}
                        disabled={isSaving || hasFewerStudentsThanRequired}
                        style={{
                          background:
                            isSaving || hasFewerStudentsThanRequired
                              ? '#94A3B8'
                              : 'linear-gradient(135deg, #1B54B5, #3B82F6)',
                          border: 'none',
                          color: '#ffffff',
                          borderRadius: '8px',
                          padding: '9px 20px',
                          fontSize: '0.88rem',
                          fontWeight: 700,
                          cursor: isSaving || hasFewerStudentsThanRequired ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '6px',
                          boxShadow: isSaving || hasFewerStudentsThanRequired ? 'none' : '0 4px 14px rgba(27, 84, 181, 0.3)',
                          transition: 'all 0.15s',
                        }}
                      >
                        {isSaving ? (
                          <>
                            <FiLoader className="spin" size={15} />
                            <span>Saving...</span>
                          </>
                        ) : (
                          <>
                            <FiCheckCircle size={15} />
                            <span>Save {ev.name} Assignment</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── CURRENT DELEGATION ASSIGNMENT SUMMARY ── */}
        <div
          style={{
            background: 'var(--white)',
            border: '1px solid var(--border-light)',
            borderRadius: 'var(--radius-xl)',
            padding: '24px',
            marginTop: '32px',
            boxShadow: 'var(--shadow-sm)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '16px',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            <div>
              <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 4px 0', color: 'var(--text-primary)' }}>
                Delegation Students &amp; Event Status
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: 0 }}>
                Overview of all registered students from {collegeData.collegeName}
              </p>
            </div>
            <span
              style={{
                fontSize: '0.82rem',
                background: allAssigned ? '#ECFDF5' : '#E8EEFB',
                color: allAssigned ? '#059669' : 'var(--primary-blue)',
                border: `1px solid ${allAssigned ? '#A7F3D0' : 'var(--border-blue)'}`,
                padding: '4px 14px',
                borderRadius: '9999px',
                fontWeight: 700,
              }}
            >
              {assignedCount} of {totalStudentsCount} Assigned
            </span>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '12px',
            }}
          >
            {students.map((st, idx) => {
              const stName = st.studentName || st.name;
              const isLeader =
                st.rollNumber === 'Leader' ||
                (collegeData?.leaderEmail &&
                  st.email &&
                  st.email.trim().toLowerCase() === collegeData.leaderEmail.trim().toLowerCase());
              const isAssigned =
                st.competition &&
                st.competition.trim() !== '' &&
                st.competition !== 'Unassigned';

              return (
                <div
                  key={idx}
                  style={{
                    background: isLeader ? '#E8EEFB' : '#F8FAFD',
                    border: isLeader
                      ? '1px solid var(--border-blue)'
                      : isAssigned
                      ? '1px solid #A7F3D0'
                      : '1px solid #CBD5E1',
                    borderRadius: 'var(--radius-md)',
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {isLeader && (
                        <span
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            background: 'var(--primary-blue)',
                            color: '#ffffff',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            textTransform: 'uppercase',
                          }}
                        >
                          ★ Leader
                        </span>
                      )}
                      <span style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {stName}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {st.email} {st.rollNumber && st.rollNumber !== 'Leader' ? `• ${st.rollNumber}` : ''}
                    </div>
                  </div>

                  {st.competition && st.competition !== 'Unassigned' ? (
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', justifyContent: 'flex-end', maxWidth: '200px' }}>
                      {st.competition.split(',').map((c, cIdx) => (
                        <span
                          key={cIdx}
                          style={{
                            fontSize: '0.74rem',
                            background: '#ECFDF5',
                            color: '#059669',
                            border: '1px solid #A7F3D0',
                            padding: '2px 8px',
                            borderRadius: '6px',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {c.trim()}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span
                      style={{
                        fontSize: '0.74rem',
                        background: '#F1F5F9',
                        color: '#64748B',
                        padding: '3px 8px',
                        borderRadius: '6px',
                        fontWeight: 600,
                      }}
                    >
                      Unassigned
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ── FEE SUMMARY & PAY NOW ── */}
        {totalStudentsCount > 0 && (
          <div
            style={{
              background: 'var(--white)',
              border: '2px solid var(--border-blue)',
              borderRadius: 'var(--radius-xl)',
              padding: '28px',
              marginTop: '32px',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '22px' }}>
              <div
                style={{
                  background: allAssigned ? '#ECFDF5' : '#E8EEFB',
                  border: `1px solid ${allAssigned ? '#A7F3D0' : 'var(--border-blue)'}`,
                  borderRadius: '10px',
                  padding: '10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FiDollarSign size={22} color={allAssigned ? '#059669' : 'var(--primary-blue)'} />
              </div>
              <div>
                <h3 style={{ fontSize: '1.2rem', fontWeight: 800, margin: 0, color: 'var(--primary-blue)' }}>
                  Registration Fee &amp; Payment
                </h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '2px 0 0 0' }}>
                  {eventName} — ₹{RATE_PER_STUDENT} per student (flat delegation fee)
                </p>
              </div>
            </div>

            {!allAssigned ? (
              /* Assignments Incomplete Notice */
              <div
                style={{
                  background: '#FFFBEB',
                  border: '1px solid #FDE68A',
                  borderRadius: 'var(--radius-md)',
                  padding: '24px 20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                  alignItems: 'center',
                  textAlign: 'center',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: '#B45309',
                    fontWeight: 800,
                    fontSize: '1rem',
                  }}
                >
                  <FiAlertCircle size={20} />
                  <span>Event Assignments In Progress ({assignedCount} of {totalStudentsCount} Students Assigned)</span>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', margin: 0, maxWidth: '620px', lineHeight: '1.55' }}>
                  {eventName} registration fee is fixed at <strong>₹{RATE_PER_STUDENT} per student</strong>. Students can participate in multiple events at no additional charge.
                  <br />
                  <span style={{ color: 'var(--text-muted)', marginTop: '6px', display: 'inline-block' }}>
                    Complete event assignments for all students to calculate and display the final total amount near the Pay Now button.
                  </span>
                </p>
                <button
                  id="pay-now-btn"
                  type="button"
                  disabled={true}
                  style={{
                    background: 'var(--light-gray)',
                    border: '1px solid #CBD5E1',
                    color: '#94A3B8',
                    borderRadius: 'var(--radius-md)',
                    padding: '14px 40px',
                    fontSize: '1rem',
                    fontWeight: 800,
                    cursor: 'not-allowed',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    marginTop: '4px',
                  }}
                >
                  <FiCreditCard size={18} />
                  Pay Now
                </button>
              </div>
            ) : (
              /* All Assignments Completed: Show Final Total Amount Near Pay Now Button */
              <div>
                {/* Fee breakdown rows */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '22px' }}>
                  {/* Rate row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#F8FAFD',
                      border: '1px solid #CBD5E1',
                      borderRadius: 'var(--radius-md)',
                      padding: '13px 18px',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Registration Fee (per student)
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        Fixed rate for {eventName} — allows multiple event participation at no extra fee
                      </div>
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary-blue)', whiteSpace: 'nowrap' }}>
                      ₹{RATE_PER_STUDENT}
                    </div>
                  </div>

                  {/* Participating Students row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#F8FAFD',
                      border: '1px solid #CBD5E1',
                      borderRadius: 'var(--radius-md)',
                      padding: '13px 18px',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                        Number of Participating Students
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        All participating students from {collegeData.collegeName} (including delegation leader)
                      </div>
                    </div>
                    <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap' }}>
                      {participatingCount}
                    </div>
                  </div>

                  {/* Calculation row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#F8FAFD',
                      border: '1px solid #CBD5E1',
                      borderRadius: 'var(--radius-md)',
                      padding: '13px 18px',
                      gap: '12px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-secondary)' }}>
                        Calculation
                      </div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                        {participatingCount} student{participatingCount !== 1 ? 's' : ''} × ₹{RATE_PER_STUDENT} (flat fee per student)
                      </div>
                    </div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--primary-blue)', whiteSpace: 'nowrap' }}>
                      {participatingCount} × ₹{RATE_PER_STUDENT} = ₹{totalFee.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>

                {/* Divider */}
                <div style={{ borderTop: '2px dashed var(--border-blue)', paddingTop: '20px' }}>
                  {/* Final Total Amount row */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: '#E8EEFB',
                      border: '1px solid var(--border-blue)',
                      borderRadius: 'var(--radius-lg)',
                      padding: '18px 24px',
                      marginBottom: '22px',
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: '0.82rem',
                          color: 'var(--primary-blue)',
                          fontWeight: 800,
                          textTransform: 'uppercase',
                          letterSpacing: '0.5px',
                          marginBottom: '2px',
                        }}
                      >
                        Final Total Amount Payable
                      </div>
                      <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                        {participatingCount} student{participatingCount !== 1 ? 's' : ''} × ₹{RATE_PER_STUDENT} — {collegeData.collegeName}
                      </div>
                    </div>
                    <div
                      id="final-total-fee"
                      style={{
                        fontSize: '2.1rem',
                        fontWeight: 900,
                        color: 'var(--primary-blue)',
                        letterSpacing: '-0.5px',
                      }}
                    >
                      ₹{totalFee.toLocaleString('en-IN')}
                    </div>
                  </div>

                  {/* Pay Now button or Confirmed Paid state */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    {isPaid ? (
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', width: '100%', maxWidth: '620px' }}>
                        <div
                          style={{
                            background: '#ECFDF5',
                            border: '1px solid #A7F3D0',
                            borderRadius: 'var(--radius-lg)',
                            padding: '18px 28px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '14px',
                            textAlign: 'center',
                            width: '100%',
                            boxSizing: 'border-box',
                          }}
                        >
                          <FiCheckCircle size={32} color="#059669" />
                          <div>
                            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#059669' }}>
                              ✓ Payment Completed & Verified (STATUS: PAID)
                            </div>
                            <div style={{ fontSize: '0.82rem', color: '#047857', marginTop: '3px', fontWeight: 600 }}>
                              Payment ID: <strong style={{ color: '#0F172A' }}>{paymentInfo.paymentId || 'N/A'}</strong> &bull; Order ID: <strong style={{ color: '#0F172A' }}>{paymentInfo.orderId || 'N/A'}</strong>
                            </div>
                            <div style={{ marginTop: '10px' }}>
                              <button
                                type="button"
                                onClick={() => navigate('/registration-success', { state: { collegeRegistrationId: collegeData?.collegeRegistrationId, collegeData } })}
                                style={{
                                  background: 'linear-gradient(135deg, #059669, #047857)',
                                  border: 'none',
                                  color: '#ffffff',
                                  padding: '8px 18px',
                                  borderRadius: '8px',
                                  fontSize: '0.85rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  boxShadow: '0 2px 8px rgba(5, 150, 105, 0.3)',
                                }}
                              >
                                <span>View Registration Summary & Passes</span>
                                <FiArrowRight size={14} />
                              </button>
                            </div>
                          </div>
                        </div>

                        <div
                          style={{
                            background: '#F0F9FF',
                            border: '1px solid #BAE6FD',
                            borderRadius: '12px',
                            padding: '16px 20px',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: '10px',
                            width: '100%',
                            boxSizing: 'border-box',
                            textAlign: 'center',
                          }}
                        >
                          <div style={{ fontSize: '0.92rem', color: '#0369A1', fontWeight: 700 }}>
                            📧 Dedicated Competition Passes via Email
                          </div>
                          <p style={{ margin: 0, fontSize: '0.82rem', color: '#475569', lineHeight: '1.45' }}>
                            Each participant registered for multiple competitions receives a distinct confirmation email and unique QR code pass per competition.
                          </p>
                          <button
                            type="button"
                            onClick={handleResendQrCodes}
                            disabled={isSendingQrCodes}
                            id="resend-qr-btn"
                            style={{
                              background: 'linear-gradient(135deg, #0284c7, #0369a1)',
                              border: 'none',
                              color: '#ffffff',
                              padding: '10px 24px',
                              borderRadius: '10px',
                              fontWeight: 700,
                              fontSize: '0.88rem',
                              cursor: isSendingQrCodes ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '8px',
                              boxShadow: '0 4px 14px rgba(2, 132, 199, 0.3)',
                              opacity: isSendingQrCodes ? 0.7 : 1,
                              marginTop: '4px',
                            }}
                          >
                            {isSendingQrCodes ? (
                              <>
                                <FiLoader className="spin" size={16} />
                                <span>Sending Distinct QR Passes...</span>
                              </>
                            ) : (
                              <>
                                <FiMail size={16} />
                                <span>Resend QR Passes to All Participants</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        id="pay-now-btn"
                        type="button"
                        onClick={handlePayNow}
                        disabled={isProcessingPayment}
                        style={{
                          background: isProcessingPayment
                            ? 'rgba(51, 65, 85, 0.6)'
                            : 'linear-gradient(135deg, #10b981, #059669)',
                          border: '1px solid rgba(16, 185, 129, 0.5)',
                          color: '#ffffff',
                          borderRadius: '12px',
                          padding: '14px 44px',
                          fontSize: '1.05rem',
                          fontWeight: 800,
                          cursor: isProcessingPayment ? 'not-allowed' : 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '10px',
                          boxShadow: isProcessingPayment ? 'none' : '0 6px 20px rgba(16, 185, 129, 0.4)',
                          transition: 'all 0.2s',
                          letterSpacing: '0.3px',
                        }}
                        onMouseEnter={(e) => {
                          if (!isProcessingPayment) {
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.boxShadow = '0 8px 24px rgba(16, 185, 129, 0.5)';
                          }
                        }}
                        onMouseLeave={(e) => {
                          if (!isProcessingPayment) {
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = '0 6px 20px rgba(16, 185, 129, 0.4)';
                          }
                        }}
                      >
                        {isProcessingPayment ? (
                          <>
                            <FiLoader className="spin" size={20} />
                            <span>Opening Razorpay Checkout...</span>
                          </>
                        ) : (
                          <>
                            <FiCreditCard size={20} />
                            <span>Pay Now — ₹{totalFee.toLocaleString('en-IN')}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Popup Modal for Alerts and Notifications */}
        <ActionPopup
          isOpen={popup.isOpen}
          type={popup.type}
          title={popup.title}
          message={popup.message}
          onClose={() => setPopup((prev) => ({ ...prev, isOpen: false }))}
        />
      </div>
    </div>
  );
};

export default EventAssignment;
