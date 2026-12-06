import React, { useState, useEffect, useRef } from 'react';
import {
  FiCamera,
  FiCheckCircle,
  FiAlertCircle,
  FiUsers,
  FiUserCheck,
  FiClock,
  FiSearch,
  FiRefreshCw,
  FiStopCircle,
  FiPlay,
  FiMapPin,
  FiAward,
  FiDownload,
  FiX,
  FiInfo,
  FiShield,
  FiChevronRight,
  FiMail
} from 'react-icons/fi';
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode';
import attendanceService from '../services/attendanceService';
import authService from '../services/authService';
import Alert from '../components/Alert';
import ActionPopup from '../components/ActionPopup';
import '../styles/dashboard.css';

const OrganizerAttendance = () => {
  // Navigation & session
  const currentUser = authService.getCurrentUser();

  // Events & Filters
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('ALL');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Summary & List
  const [attendanceSummary, setAttendanceSummary] = useState({
    totalRegistered: 0,
    totalPresent: 0,
    totalPending: 0,
    records: [],
  });
  const [loadingList, setLoadingList] = useState(false);

  // Scanner state
  const [isScanning, setIsScanning] = useState(false);
  const [isStarting, setIsStarting] = useState(false);
  const [scanStatus, setScanStatus] = useState('Idle');
  const [scannerError, setScannerError] = useState('');
  const [processingScan, setProcessingScan] = useState(false);
  const [manualToken, setManualToken] = useState('');
  const [scanResult, setScanResult] = useState(null); // Latest verified participant
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [availableCameras, setAvailableCameras] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [scanFlash, setScanFlash] = useState(false);
  const [popup, setPopup] = useState({
    isOpen: false,
    type: 'success',
    title: '',
    message: '',
  });

  // QR preview modal
  const [previewToken, setPreviewToken] = useState(null);
  const [isEmailingQr, setIsEmailingQr] = useState(false);

  const handleEmailQrPass = async (record) => {
    if (!record) return;
    setIsEmailingQr(true);
    try {
      if (record.studentRegistrationId) {
        await attendanceService.sendQrEmailForRegistration(record.studentRegistrationId);
      } else if (record.email) {
        await attendanceService.sendQrEmailsForStudent(record.email);
      } else {
        throw new Error('Registration ID or student email not found.');
      }
      const successMsg = `Distinct QR pass for "${record.eventName || 'Competition'}" sent to ${record.studentName} (${record.email || 'Email'})!`;
      setAlertMsg({
        type: 'success',
        text: successMsg,
      });
      setPopup({
        isOpen: true,
        type: 'success',
        title: 'QR Pass Dispatched',
        message: successMsg,
      });
    } catch (err) {
      const errorMsg = err?.response?.data?.message || err?.message || 'Failed to email QR pass.';
      setAlertMsg({
        type: 'error',
        text: errorMsg,
      });
      setPopup({
        isOpen: true,
        type: 'error',
        title: 'Action Failed',
        message: errorMsg,
      });
    } finally {
      setIsEmailingQr(false);
    }
  };

  const handleReadyForNextScan = () => {
    setScanResult(null);
    setManualToken('');
    lastScannedTokenRef.current = '';
    lastScanTimestampRef.current = 0;
    setScanStatus('Ready for scan');
    if (!isScanning && !isStarting) {
      startCamera();
    }
  };

  const scannerRef = useRef(null);
  const isStartingRef = useRef(false);
  const isMountedRef = useRef(true);
  const isProcessingRef = useRef(false);
  const lastScannedTokenRef = useRef('');
  const lastScanTimestampRef = useRef(0);

  const audioCtxRef = useRef(null);

  const getAudioContext = () => {
    try {
      if (!audioCtxRef.current) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          audioCtxRef.current = new AudioCtx();
        }
      }
      if (audioCtxRef.current && audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume();
      }
      return audioCtxRef.current;
    } catch {
      return null;
    }
  };

  // Instant zero-lag audio feedback using cached AudioContext
  const playAudioBeep = (isSuccess) => {
    try {
      const ctx = getAudioContext();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = isSuccess ? 'sine' : 'sawtooth';
      osc.frequency.setValueAtTime(isSuccess ? 880 : 250, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + (isSuccess ? 0.15 : 0.25));
      osc.start();
      osc.stop(ctx.currentTime + (isSuccess ? 0.15 : 0.25));
    } catch (e) {
      // AudioContext policy or unsupported
    }
  };

  // Helper to extract clean token from URL, JSON, or formatted string
  const extractCleanToken = (raw) => {
    if (!raw || typeof raw !== 'string') return '';
    let token = raw.trim();

    // Strip leading label prefixes
    if (token.toUpperCase().startsWith('TOKEN:')) {
      token = token.substring(6).trim();
    } else if (token.toUpperCase().startsWith('TOKEN :')) {
      token = token.substring(7).trim();
    } else if (token.toUpperCase().startsWith('PASS:')) {
      token = token.substring(5).trim();
    }

    // If JSON format
    if (token.startsWith('{') && token.endsWith('}')) {
      try {
        const parsed = JSON.parse(token);
        if (parsed.token) return String(parsed.token).trim();
      } catch (e) {}
    }

    // If URL containing /qr/
    if (token.includes('/qr/')) {
      token = token.substring(token.lastIndexOf('/qr/') + 4);
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      try {
        const url = new URL(token);
        if (url.searchParams.has('token')) {
          return url.searchParams.get('token').trim();
        }
        const parts = url.pathname.split('/').filter(Boolean);
        if (parts.length > 0) {
          token = parts[parts.length - 1];
        }
      } catch (e) {}
    }

    if (token.includes('?')) {
      token = token.substring(0, token.indexOf('?'));
    }
    if (token.includes('&')) {
      token = token.substring(0, token.indexOf('&'));
    }

    return token.replace(/^["']|["']$/g, '').trim();
  };

  // Load events assigned to organizer
  const loadEvents = async () => {
    try {
      const eventList = await attendanceService.getMyEvents();
      setEvents(eventList || []);
      // Default to 'ALL' (Auto-Detect mode) so any registered pass for organizer's events is marked instantly
      if (!selectedEventId) {
        setSelectedEventId('ALL');
      }
    } catch (err) {
      console.error('Failed to load organizer events:', err);
    }
  };

  // Load attendance list & counts
  const loadAttendance = async (eventId = selectedEventId, searchQuery = search, status = statusFilter, isBackground = false) => {
    if (!isBackground) {
      setLoadingList(true);
    }
    try {
      const res = await attendanceService.getAttendanceList({
        eventId: eventId && eventId !== 'ALL' ? Number(eventId) : null,
        search: searchQuery,
        status: status,
      });
      if (isMountedRef.current) {
        setAttendanceSummary(res || { totalRegistered: 0, totalPresent: 0, totalPending: 0, records: [] });
      }
    } catch (err) {
      console.error('Failed to load attendance list:', err);
      if (!isBackground && isMountedRef.current) {
        setAlertMsg({
          type: 'error',
          text: err.response?.data?.message || 'Failed to load attendance records.',
        });
      }
    } finally {
      if (!isBackground && isMountedRef.current) {
        setLoadingList(false);
      }
    }
  };

  useEffect(() => {
    loadEvents();
  }, []);

  useEffect(() => {
    loadAttendance(selectedEventId, search, statusFilter);
  }, [selectedEventId, statusFilter]);

  // Handle Search submit
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadAttendance(selectedEventId, search, statusFilter);
  };

  // Process Scanned or Entered Token with fast non-freezing camera loop
  const handleVerifyToken = async (rawToken, fromCamera = false) => {
    const token = extractCleanToken(rawToken);

    if (!token) {
      setAlertMsg({ type: 'warning', text: 'Please enter or scan a valid attendance QR token or roll number.' });
      return;
    }

    // Debounce duplicate scans for the SAME token within 1.2 seconds
    const now = Date.now();
    if (fromCamera && token === lastScannedTokenRef.current && now - lastScanTimestampRef.current < 1200) {
      return;
    }

    // Prevent re-processing while an API request is already running
    if (isProcessingRef.current) return;
    isProcessingRef.current = true;
    setProcessingScan(true);
    setScanStatus('Verifying pass...');
    setAlertMsg({ type: '', text: '' });

    // Note: Do NOT call scanner.pause(true) here!
    // Keeping the camera stream running smoothly avoids browser video stream freezing/glitches.

    try {
      const res = await attendanceService.scanAttendance({
        token: token,
        eventId: selectedEventId && selectedEventId !== 'ALL' ? Number(selectedEventId) : null,
      });

      lastScannedTokenRef.current = token;
      lastScanTimestampRef.current = Date.now();
      playAudioBeep(true);

      // Trigger instantaneous green flash animation
      setScanFlash(true);
      setTimeout(() => setScanFlash(false), 500);

      if (isMountedRef.current) {
        setScanResult(res);
        setManualToken('');
        setScanStatus('Attendance marked successfully');
        const successMsg = `Attendance marked successfully for ${res.studentName} (${res.rollNumber}) in "${res.eventName}"!`;
        setAlertMsg({
          type: 'success',
          text: successMsg,
        });
        setPopup({
          isOpen: true,
          type: 'success',
          title: 'Attendance Marked Successfully',
          message: `${res.studentName} (${res.rollNumber || 'Roll No'}) from ${res.college || 'College'} verified for "${res.eventName}".`,
        });

        // Instant optimistic list update for 0ms UI delay
        setAttendanceSummary((prev) => {
          if (!prev || !prev.records) return prev;
          let changed = false;
          const updatedRecords = prev.records.map((r) => {
            if (
              r.token === res.token ||
              (r.studentRegistrationId && r.studentRegistrationId === res.studentRegistrationId && r.eventName === res.eventName)
            ) {
              changed = true;
              return {
                ...r,
                attendanceStatus: 'PRESENT',
                formattedAttendanceTime: res.scanTime || 'Just now',
              };
            }
            return r;
          });
          const inc = changed ? 1 : 0;
          return {
            ...prev,
            totalPresent: (prev.totalPresent || 0) + inc,
            totalPending: Math.max(0, (prev.totalPending || 0) - inc),
            records: updatedRecords,
          };
        });
      }

      // Refresh table and stats in background silently without UI flickers
      loadAttendance(selectedEventId, search, statusFilter, true);
    } catch (err) {
      playAudioBeep(false);
      console.error('Attendance scan verification error:', err);
      const status = err.response?.status;
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Attendance verification failed. Token could not be verified.';

      if (isMountedRef.current) {
        if (status === 409) {
          setScanStatus('Attendance already marked');
        } else if (status === 400) {
          if (errMsg.toLowerCase().includes('another event') || errMsg.toLowerCase().includes('scanner is set to')) {
            setScanStatus('QR from another event');
          } else {
            setScanStatus('Invalid QR code');
          }
        } else if (status === 403) {
          setScanStatus('Unauthorized');
        } else if (status === 404) {
          setScanStatus('Student not registered');
        } else {
          setScanStatus('Verification error');
        }

        setAlertMsg({ type: 'error', text: errMsg });
        setPopup({
          isOpen: true,
          type: 'error',
          title: 'Verification Failed',
          message: errMsg,
        });
      }
    } finally {
      // Rapid 250ms cooldown before accepting next participant's scan
      setTimeout(() => {
        if (!isMountedRef.current) return;
        setProcessingScan(false);
        isProcessingRef.current = false;
        setScanStatus((prev) => (prev.includes('successfully') ? 'Ready for Next Scan' : prev));
      }, 250);
    }
  };

  // Helper to safely stop and clear an Html5Qrcode instance
  const stopScannerInstance = async (scanner) => {
    if (!scanner) return;
    try {
      const state = scanner.getState();
      if (state === 2 || state === 3) {
        // SCANNING (2) or PAUSED (3)
        await scanner.stop();
      }
    } catch (e) {
      console.warn('Scanner stop warning:', e);
    }
    try {
      scanner.clear();
    } catch (e) {
      console.warn('Scanner clear warning:', e);
    }
  };

  const clearViewportDom = () => {
    const el = document.getElementById('qr-reader-viewport');
    if (el) {
      el.innerHTML = '';
    }
  };

  const cleanUpCurrentScanner = async () => {
    if (scannerRef.current) {
      const scanner = scannerRef.current;
      scannerRef.current = null;
      await stopScannerInstance(scanner);
    }
    clearViewportDom();
  };

  // Start Camera Scanner with single-flight lifecycle and proper multi-camera fallback
  const startCamera = async (cameraId = null) => {
    // 1. Prevent concurrent camera start operations
    if (isStartingRef.current) {
      console.warn('Camera start already in progress, ignoring duplicate call');
      return;
    }
    isStartingRef.current = true;
    setIsStarting(true);
    setScannerError('');
    setAlertMsg({ type: '', text: '' });
    setScanStatus('Starting camera...');

    try {
      // 2. Safely stop and cleanup any existing scanner instance first
      await cleanUpCurrentScanner();

      if (!isMountedRef.current) return;

      // 3. Check if mediaDevices API is supported (requires localhost or HTTPS)
      if (
        typeof window !== 'undefined' &&
        !window.isSecureContext &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        throw new Error('CAMERA_INSECURE_CONTEXT');
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('CAMERA_API_UNSUPPORTED');
      }

      // 4. Sanitize requested cameraId - MUST be a valid string deviceId, never an event object
      const requestedCameraId =
        typeof cameraId === 'string' && cameraId.trim().length > 0 ? cameraId.trim() : null;

      // 5. Enumerate available cameras (triggers permission prompt cleanly via Html5Qrcode)
      let camList = [];
      try {
        camList = await Html5Qrcode.getCameras();
        if (isMountedRef.current && camList && camList.length > 0) {
          setAvailableCameras(camList);
        }
      } catch (camErr) {
        console.warn('getCameras notification:', camErr);
        const name = camErr?.name || '';
        const msg = String(camErr?.message || camErr || '');
        if (
          name === 'NotAllowedError' ||
          name === 'PermissionDeniedError' ||
          msg.toLowerCase().includes('permission') ||
          msg.toLowerCase().includes('not allowed')
        ) {
          throw camErr;
        }
      }

      if (!isMountedRef.current) return;

      // 6. Determine primary camera target and fallback target
      // Format must be either a string (deviceId) or object with exactly 1 key ({ facingMode: 'environment' } / { facingMode: 'user' })
      let primaryTarget;
      let fallbackTarget = null;

      if (requestedCameraId) {
        primaryTarget = requestedCameraId;
        setSelectedCameraId(requestedCameraId);
        fallbackTarget = { facingMode: 'environment' };
      } else if (
        selectedCameraId &&
        typeof selectedCameraId === 'string' &&
        camList.some((c) => c.id === selectedCameraId)
      ) {
        primaryTarget = selectedCameraId;
        fallbackTarget = { facingMode: 'environment' };
      } else if (camList && camList.length > 0) {
        // Prefer rear / back camera on mobile devices
        const rearCam = camList.find((c) => /back|rear|environment/i.test(c.label));
        if (rearCam) {
          primaryTarget = rearCam.id;
          setSelectedCameraId(rearCam.id);
          const otherCam = camList.find((c) => c.id !== rearCam.id);
          fallbackTarget = otherCam ? otherCam.id : { facingMode: 'user' };
        } else {
          primaryTarget = camList[0].id;
          setSelectedCameraId(camList[0].id);
          fallbackTarget = camList.length > 1 ? camList[1].id : { facingMode: 'environment' };
        }
      } else {
        // No enumerated camera list available, fallback to facingMode constraints
        primaryTarget = { facingMode: 'environment' };
        fallbackTarget = { facingMode: 'user' };
      }

      // Ensure viewport element is visible and clean in DOM
      setIsScanning(true);
      const viewportEl = document.getElementById('qr-reader-viewport');
      if (viewportEl) {
        viewportEl.style.display = 'block';
      }

      const scanConfig = {
        fps: 30, // 30 frames/sec for instantaneous recognition
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          // Generous 90% scanning area so camera captures QR code instantly without precision centering
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const size = Math.max(260, Math.floor(minEdge * 0.90));
          return { width: size, height: size };
        },
        aspectRatio: 1.0,
        disableFlip: false,
      };

      // Restrict decoder to ONLY QR_CODE format (skips 15 unused 1D/2D formats)
      // and enable native hardware BarcodeDetector acceleration on Chrome/Edge/Android
      const scannerConfig = {
        formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
        verbose: false,
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true,
        },
      };

      let started = false;
      let startError = null;

      // 7. Attempt primary camera start with dedicated scanner instance
      const primaryScanner = new Html5Qrcode('qr-reader-viewport', scannerConfig);
      scannerRef.current = primaryScanner;

      try {
        await primaryScanner.start(
          primaryTarget,
          scanConfig,
          (decodedText) => {
            handleVerifyToken(decodedText, true);
          },
          () => {} // Frame error callback (empty, frame non-detections are normal)
        );
        started = true;
      } catch (firstErr) {
        console.warn('Primary camera start failed:', firstErr);
        startError = firstErr;
      }

      // If component unmounted while starting
      if (!isMountedRef.current) {
        await stopScannerInstance(primaryScanner);
        clearViewportDom();
        scannerRef.current = null;
        return;
      }

      // 8. If primary start failed, cleanly stop/cleanup before attempting fallback
      if (!started) {
        await stopScannerInstance(primaryScanner);
        clearViewportDom();
        scannerRef.current = null;

        const errName = startError?.name || '';
        const errMsg = String(startError?.message || startError || '');
        const isPermissionDenied =
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errMsg.toLowerCase().includes('permission') ||
          errMsg.toLowerCase().includes('not allowed');

        // Do not attempt fallback if user denied camera permission
        if (
          !isPermissionDenied &&
          fallbackTarget &&
          JSON.stringify(fallbackTarget) !== JSON.stringify(primaryTarget)
        ) {
          console.log('Attempting fallback camera target:', fallbackTarget);
          setScanStatus('Switching camera...');

          if (!isMountedRef.current) return;

          // Create a brand new scanner instance for fallback to prevent transition collision
          const fallbackScanner = new Html5Qrcode('qr-reader-viewport', scannerConfig);
          scannerRef.current = fallbackScanner;

          try {
            await fallbackScanner.start(
              fallbackTarget,
              scanConfig,
              (decodedText) => {
                handleVerifyToken(decodedText, true);
              },
              () => {}
            );
            started = true;
            startError = null;
          } catch (fallbackErr) {
            console.warn('Fallback camera start failed:', fallbackErr);
            await stopScannerInstance(fallbackScanner);
            clearViewportDom();
            scannerRef.current = null;
            startError = fallbackErr;
          }
        }
      }

      if (!isMountedRef.current) {
        if (scannerRef.current) {
          await stopScannerInstance(scannerRef.current);
          clearViewportDom();
          scannerRef.current = null;
        }
        return;
      }

      if (started) {
        setScanStatus('Scanning...');
      } else {
        throw startError || new Error('Failed to start camera scanner.');
      }
    } catch (err) {
      console.error('Camera startup error:', err);
      await cleanUpCurrentScanner();

      if (isMountedRef.current) {
        setIsScanning(false);
        const name = err?.name || '';
        const msg = String(err?.message || err || '');

        if (
          name === 'NotAllowedError' ||
          name === 'PermissionDeniedError' ||
          msg.toLowerCase().includes('permission') ||
          msg.toLowerCase().includes('not allowed')
        ) {
          setScannerError(
            'Camera permission denied. Please click the lock or camera icon in your browser URL bar, grant Camera permissions, and try again.'
          );
          setScanStatus('Camera permission denied');
        } else if (
          name === 'NotReadableError' ||
          name === 'TrackStartError' ||
          msg.toLowerCase().includes('in use') ||
          msg.toLowerCase().includes('could not start video source')
        ) {
          setScannerError(
            'Camera is already in use by another application or tab. Please close other camera apps and try again.'
          );
          setScanStatus('Camera already in use');
        } else if (
          name === 'NotFoundError' ||
          name === 'DevicesNotFoundError' ||
          msg.toLowerCase().includes('not found') ||
          msg.toLowerCase().includes('no camera')
        ) {
          setScannerError(
            'No camera hardware found on this device. You can verify participant passes using the manual token entry below.'
          );
          setScanStatus('No camera detected');
        } else if (
          msg === 'CAMERA_INSECURE_CONTEXT' ||
          msg === 'CAMERA_API_UNSUPPORTED' ||
          !navigator.mediaDevices?.getUserMedia
        ) {
          setScannerError(
            'Camera access requires a secure context (HTTPS) or localhost. Please open the app via http://localhost or HTTPS.'
          );
          setScanStatus('Insecure connection');
        } else {
          setScannerError('Unable to start camera: ' + msg);
          setScanStatus('Camera error');
        }
      }
    } finally {
      isStartingRef.current = false;
      if (isMountedRef.current) {
        setIsStarting(false);
      }
    }
  };

  // Stop Camera Scanner
  const stopCamera = async () => {
    setScanStatus('Stopping camera...');
    try {
      await cleanUpCurrentScanner();
    } catch (err) {
      console.warn('Error stopping camera scanner:', err);
    } finally {
      if (isMountedRef.current) {
        setIsScanning(false);
        setScanStatus('Idle');
      }
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (scannerRef.current) {
        const scanner = scannerRef.current;
        scannerRef.current = null;
        try {
          const state = scanner.getState();
          if (state === 2 || state === 3) {
            scanner
              .stop()
              .catch(() => {})
              .finally(() => {
                try {
                  scanner.clear();
                } catch (e) {}
                clearViewportDom();
              });
          } else {
            try {
              scanner.clear();
            } catch (e) {}
            clearViewportDom();
          }
        } catch (e) {
          clearViewportDom();
        }
      } else {
        clearViewportDom();
      }
    };
  }, []);

  const totalRegistered = attendanceSummary.totalRegistered || 0;
  const totalPresent = attendanceSummary.totalPresent || 0;
  const totalPending = attendanceSummary.totalPending || 0;
  const presentPercent = totalRegistered > 0 ? Math.round((totalPresent / totalRegistered) * 100) : 0;

  return (
    <div className="dashboard-view-container" style={{ paddingBottom: '80px' }}>
      {/* Hero Welcome Banner */}
      <section className="dash-hero-card" style={{ marginBottom: '24px' }}>
        <div
          className="hero-glow-blob"
          style={{
            background: 'radial-gradient(circle, rgba(16, 185, 129, 0.25), transparent 70%)',
          }}
        ></div>
        <div className="hero-text-content">
          <div
            className="hero-badge"
            style={{
              background: 'rgba(16, 185, 129, 0.15)',
              borderColor: 'rgba(16, 185, 129, 0.3)',
              color: '#34d399',
            }}
          >
            <FiShield />
            <span>QR Attendance System</span>
          </div>
          <h1 className="hero-heading" style={{ fontSize: '1.9rem', margin: '10px 0 6px' }}>
            Event Attendance &amp; QR Verification
          </h1>
          <p className="hero-subheading" style={{ maxWidth: '650px', fontSize: '0.95rem' }}>
            Scan participant event passes with the camera for automated instant verification.
            Only assigned organizers can mark attendance.
          </p>
        </div>
      </section>

      {/* Global Alert Notification */}
      {alertMsg.text && (
        <div style={{ marginBottom: '24px' }}>
          <Alert type={alertMsg.type} message={alertMsg.text} onClose={() => setAlertMsg({ type: '', text: '' })} />
        </div>
      )}

      {/* ── Summary Stats Grid ── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
          gap: '16px',
          marginBottom: '28px',
        }}
      >
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '16px',
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            boxShadow: '0 4px 12px rgba(27, 84, 181, 0.05)',
          }}
        >
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '12px',
              background: 'rgba(27, 84, 181, 0.1)',
              color: 'var(--primary-blue, #1B54B5)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
            }}
          >
            <FiUsers />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: '#64748B', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Total Registered
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)' }}>
              {totalRegistered}
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid rgba(16, 185, 129, 0.4)',
            borderRadius: '16px',
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            boxShadow: '0 4px 12px rgba(16, 185, 129, 0.08)',
          }}
        >
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '12px',
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#059669',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
            }}
          >
            <FiUserCheck />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: '#059669', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Total Present
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#059669' }}>
              {totalPresent}
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '16px',
            padding: '20px 24px',
            display: 'flex',
            alignItems: 'center',
            gap: '16px',
            boxShadow: '0 4px 12px rgba(27, 84, 181, 0.05)',
          }}
        >
          <div
            style={{
              width: '50px',
              height: '50px',
              borderRadius: '12px',
              background: 'rgba(245, 158, 11, 0.12)',
              color: '#D97706',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '24px',
            }}
          >
            <FiClock />
          </div>
          <div>
            <div style={{ fontSize: '0.8rem', color: '#D97706', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>
              Pending Attendance
            </div>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)' }}>
              {totalPending}
            </div>
          </div>
        </div>

        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '16px',
            padding: '20px 24px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            boxShadow: '0 4px 12px rgba(27, 84, 181, 0.05)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
            <span style={{ fontSize: '0.8rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Turnout</span>
            <span style={{ fontSize: '0.85rem', fontWeight: 800, color: 'var(--primary-blue, #1B54B5)' }}>{presentPercent}%</span>
          </div>
          <div style={{ width: '100%', height: '8px', background: '#E2E8F0', borderRadius: '4px', overflow: 'hidden' }}>
            <div
              style={{
                width: `${presentPercent}%`,
                height: '100%',
                background: 'linear-gradient(90deg, #1B54B5, #547EEB)',
                borderRadius: '4px',
                transition: 'width 0.5s ease',
              }}
            ></div>
          </div>
        </div>
      </div>

      {/* ── Main QR Scanner & Scan Result Two-Column Layout ── */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
          gap: '24px',
          marginBottom: '36px',
        }}
      >
        {/* Left Column: QR Camera Scanner */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '20px',
            padding: '24px',
            boxShadow: '0 8px 24px rgba(27, 84, 181, 0.06)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <div
                style={{
                  width: '36px',
                  height: '36px',
                  borderRadius: '10px',
                  background: 'rgba(27, 84, 181, 0.1)',
                  color: 'var(--primary-blue, #1B54B5)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <FiCamera size={20} />
              </div>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: 'var(--text-primary, #0F172A)' }}>
                QR Camera Scanner
              </h2>
            </div>

            {/* Start/Stop Button */}
            {!isScanning ? (
              <button
                type="button"
                onClick={() => startCamera()}
                disabled={isStarting}
                id="start-scanner-btn"
                style={{
                  background: isStarting
                    ? 'rgba(27, 84, 181, 0.5)'
                    : 'linear-gradient(135deg, #1B54B5, #547EEB)',
                  border: 'none',
                  color: '#FFFFFF',
                  padding: '9px 18px',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: isStarting ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(27, 84, 181, 0.25)',
                  transition: 'all 0.2s',
                }}
              >
                {isStarting ? (
                  <>
                    <FiRefreshCw size={16} className="spin-icon" />
                    <span>Starting...</span>
                  </>
                ) : (
                  <>
                    <FiPlay size={16} />
                    <span>Start Scanner</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                onClick={stopCamera}
                id="stop-scanner-btn"
                style={{
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                  border: 'none',
                  color: '#ffffff',
                  padding: '9px 18px',
                  borderRadius: '10px',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)',
                  transition: 'all 0.2s',
                }}
              >
                <FiStopCircle size={16} />
                <span>Stop Scanner</span>
              </button>
            )}
          </div>

          <style>{`
            @keyframes scanLaserLine {
              0% { top: 10%; opacity: 0.8; }
              50% { top: 88%; opacity: 1; }
              100% { top: 10%; opacity: 0.8; }
            }
            @keyframes reticleGlow {
              0%, 100% { border-color: rgba(27, 84, 181, 0.7); box-shadow: 0 0 12px rgba(27, 84, 181, 0.3); }
              50% { border-color: rgba(84, 126, 235, 0.9); box-shadow: 0 0 18px rgba(84, 126, 235, 0.5); }
            }
            #qr-reader-viewport video {
              width: 100% !important;
              height: 100% !important;
              object-fit: cover !important;
              border-radius: 14px;
            }
          `}</style>

          {/* Camera switcher if multiple cameras exist */}
          {availableCameras.length > 1 && (
            <div style={{ marginBottom: '14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '0.78rem', color: '#64748B' }}>Camera Source:</span>
              <select
                value={selectedCameraId}
                disabled={isStarting}
                onChange={(e) => {
                  const newId = e.target.value;
                  setSelectedCameraId(newId);
                  if (isScanning && !isStarting) {
                    startCamera(newId);
                  }
                }}
                style={{
                  background: '#FFFFFF',
                  border: '1px solid #CBD5E1',
                  borderRadius: '6px',
                  color: '#0F172A',
                  padding: '5px 10px',
                  fontSize: '0.8rem',
                  outline: 'none',
                  maxWidth: '220px',
                  cursor: isStarting ? 'not-allowed' : 'pointer',
                  opacity: isStarting ? 0.6 : 1,
                }}
              >
                {availableCameras.map((cam, idx) => (
                  <option key={cam.id} value={cam.id}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Scanner Viewport */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              minHeight: '300px',
              height: '320px',
              background: '#090D16',
              borderRadius: '16px',
              border: isScanning
                ? scanFlash
                  ? '3px solid #10b981'
                  : '2px solid var(--primary-blue, #1B54B5)'
                : '1.5px dashed #CBD5E1',
              boxShadow: scanFlash
                ? '0 0 35px rgba(16, 185, 129, 0.85), inset 0 0 25px rgba(16, 185, 129, 0.4)'
                : isScanning
                ? '0 4px 20px rgba(0,0,0,0.15)'
                : 'none',
              transition: 'border 0.2s, box-shadow 0.2s',
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: 'center',
              marginBottom: '18px',
            }}
          >
            {/* Html5Qrcode target div */}
            <div
              id="qr-reader-viewport"
              style={{
                width: '100%',
                height: '100%',
                display: isScanning ? 'block' : 'none',
              }}
            ></div>

            {!isScanning && (
              <div style={{ textAlign: 'center', padding: '30px 20px', color: '#94a3b8' }}>
                <FiCamera size={44} style={{ marginBottom: '12px', opacity: 0.8, color: 'var(--secondary-blue, #547EEB)' }} />
                <p style={{ margin: '0 0 6px', fontWeight: 700, color: '#FFFFFF', fontSize: '0.95rem' }}>
                  Camera is Currently Inactive
                </p>
                <p style={{ margin: '0 0 16px', fontSize: '0.82rem', color: '#94A3B8', maxWidth: '320px' }}>
                  Click <strong>Start Scanner</strong> above to activate your device's camera. Works with printed passes and phone screens.
                </p>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: '#60A5FA', background: 'rgba(59, 130, 246, 0.15)', padding: '4px 12px', borderRadius: '12px' }}>
                  <FiInfo size={14} /> Supports laptop webcams &amp; mobile rear cameras
                </div>
              </div>
            )}

            {/* Viewfinder Overlays when Camera is Live */}
            {isScanning && (
              <>
                {/* Live Status Pill */}
                <div
                  style={{
                    position: 'absolute',
                    top: '12px',
                    left: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    background: 'rgba(15, 23, 42, 0.85)',
                    backdropFilter: 'blur(4px)',
                    padding: '5px 12px',
                    borderRadius: '20px',
                    border: '1px solid rgba(84, 126, 235, 0.5)',
                    color: scanStatus.includes('already')
                      ? '#fbbf24'
                      : scanStatus.includes('Invalid') || scanStatus.includes('error') || scanStatus.includes('another')
                      ? '#f87171'
                      : '#34d399',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    zIndex: 25,
                    boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                  }}
                >
                  <span
                    style={{
                      width: '8px',
                      height: '8px',
                      borderRadius: '50%',
                      background: scanStatus.includes('already')
                        ? '#fbbf24'
                        : scanStatus.includes('Invalid') || scanStatus.includes('error') || scanStatus.includes('another')
                        ? '#ef4444'
                        : '#10b981',
                      boxShadow: '0 0 8px currentColor',
                    }}
                  ></span>
                  <span>{scanStatus}</span>
                </div>

                {/* Reticle Target Area with Glowing Corners */}
                <div
                  style={{
                    position: 'absolute',
                    width: '210px',
                    height: '210px',
                    pointerEvents: 'none',
                    zIndex: 15,
                    animation: 'reticleGlow 3s infinite',
                    border: '1.5px dashed rgba(84, 126, 235, 0.5)',
                    borderRadius: '12px',
                  }}
                >
                  {/* Top-Left Corner */}
                  <div style={{ position: 'absolute', top: '-2px', left: '-2px', width: '22px', height: '22px', borderTop: '4px solid var(--primary-blue, #1B54B5)', borderLeft: '4px solid var(--primary-blue, #1B54B5)', borderTopLeftRadius: '6px' }} />
                  {/* Top-Right Corner */}
                  <div style={{ position: 'absolute', top: '-2px', right: '-2px', width: '22px', height: '22px', borderTop: '4px solid var(--primary-blue, #1B54B5)', borderRight: '4px solid var(--primary-blue, #1B54B5)', borderTopRightRadius: '6px' }} />
                  {/* Bottom-Left Corner */}
                  <div style={{ position: 'absolute', bottom: '-2px', left: '-2px', width: '22px', height: '22px', borderBottom: '4px solid var(--primary-blue, #1B54B5)', borderLeft: '4px solid var(--primary-blue, #1B54B5)', borderBottomLeftRadius: '6px' }} />
                  {/* Bottom-Right Corner */}
                  <div style={{ position: 'absolute', bottom: '-2px', right: '-2px', width: '22px', height: '22px', borderBottom: '4px solid var(--primary-blue, #1B54B5)', borderRight: '4px solid var(--primary-blue, #1B54B5)', borderBottomRightRadius: '6px' }} />
                </div>

                {/* Sweeping Laser Beam */}
                {!processingScan && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '18%',
                      right: '18%',
                      height: '3px',
                      background: 'linear-gradient(90deg, transparent, #1B54B5, #547EEB, transparent)',
                      boxShadow: '0 0 12px #547EEB, 0 0 20px #1B54B5',
                      animation: 'scanLaserLine 2.2s ease-in-out infinite',
                      pointerEvents: 'none',
                      zIndex: 18,
                    }}
                  />
                )}

                {/* Guide Text */}
                <div
                  style={{
                    position: 'absolute',
                    bottom: '10px',
                    background: 'rgba(3, 7, 18, 0.75)',
                    padding: '3px 12px',
                    borderRadius: '12px',
                    fontSize: '0.72rem',
                    color: '#FFFFFF',
                    zIndex: 25,
                    pointerEvents: 'none',
                  }}
                >
                  Align participant QR pass inside the frame
                </div>
              </>
            )}

            {/* Processing Overlay */}
            {processingScan && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(3, 7, 18, 0.85)',
                  backdropFilter: 'blur(3px)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  color: '#60A5FA',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  zIndex: 30,
                }}
              >
                <div className="spinner-border" style={{ width: '32px', height: '32px', borderColor: '#38bdf8', borderRightColor: 'transparent' }}></div>
                <span>Verifying pass &amp; recording attendance...</span>
              </div>
            )}
          </div>

          {scannerError && (
            <div
              style={{
                background: 'rgba(239, 68, 68, 0.1)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                borderRadius: '10px',
                padding: '12px 14px',
                fontSize: '0.82rem',
                color: '#DC2626',
                marginBottom: '16px',
                display: 'flex',
                gap: '8px',
                alignItems: 'center',
              }}
            >
              <FiAlertCircle size={18} style={{ flexShrink: 0 }} />
              <span>{scannerError}</span>
            </div>
          )}

          {/* Manual Token Verification Fallback */}
          <div
            style={{
              background: '#F8FAFC',
              borderRadius: '12px',
              padding: '16px',
              border: '1px solid #E2E8F0',
            }}
          >
            <label
              style={{
                display: 'block',
                fontSize: '0.8rem',
                fontWeight: 700,
                color: 'var(--text-secondary, #475569)',
                marginBottom: '8px',
              }}
            >
              Manual Verification (QR Token or Student Roll Number)
            </label>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <input
                type="text"
                placeholder="e.g. ATT-4F7B8C92D1... or Student Roll Number (23CS101)"
                value={manualToken}
                onChange={(e) => setManualToken(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleVerifyToken(manualToken);
                  }
                }}
                id="manual-token-input"
                style={{
                  flex: '1 1 200px',
                  background: '#FFFFFF',
                  border: '1.5px solid #CBD5E1',
                  borderRadius: '8px',
                  padding: '9px 12px',
                  color: '#0F172A',
                  fontSize: '0.85rem',
                  fontFamily: 'monospace',
                  outline: 'none',
                }}
              />
              <button
                type="button"
                onClick={() => handleVerifyToken(manualToken)}
                disabled={processingScan || !manualToken.trim()}
                id="verify-token-btn"
                style={{
                  background: manualToken.trim() ? 'var(--primary-blue, #1B54B5)' : '#E2E8F0',
                  color: manualToken.trim() ? '#ffffff' : '#94a3b8',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '9px 18px',
                  fontWeight: 600,
                  fontSize: '0.85rem',
                  cursor: manualToken.trim() ? 'pointer' : 'not-allowed',
                  transition: 'all 0.2s',
                }}
              >
                Verify
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Last Scanned Participant Result */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: '20px',
            padding: '24px',
            boxShadow: '0 8px 24px rgba(27, 84, 181, 0.06)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '10px',
                background: 'rgba(27, 84, 181, 0.1)',
                color: 'var(--primary-blue, #1B54B5)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <FiCheckCircle size={20} />
            </div>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, margin: 0, color: 'var(--text-primary, #0F172A)' }}>
              Latest Verified Attendee
            </h2>
          </div>

          {scanResult ? (
            <div
              style={{
                flex: 1,
                background: 'linear-gradient(145deg, #F0FDF4 0%, #ECFDF5 100%)',
                border: '1.5px solid #A7F3D0',
                borderRadius: '16px',
                padding: '24px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
                  <span
                    style={{
                      background: '#10B981',
                      color: '#FFFFFF',
                      padding: '4px 12px',
                      borderRadius: '20px',
                      fontSize: '0.75rem',
                      fontWeight: 800,
                      letterSpacing: '0.06em',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <span
                      style={{
                        width: '6px',
                        height: '6px',
                        borderRadius: '50%',
                        background: '#FFFFFF',
                      }}
                    ></span>
                    ATTENDANCE MARKED
                  </span>

                  <span style={{ fontSize: '0.8rem', color: '#64748B', fontWeight: 600 }}>
                    {scanResult.scanTime || 'Just now'}
                  </span>
                </div>

                <h3 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary, #0F172A)', margin: '0 0 6px' }}>
                  {scanResult.studentName}
                </h3>
                <div style={{ fontSize: '0.9rem', color: 'var(--primary-blue, #1B54B5)', fontWeight: 700, marginBottom: '18px' }}>
                  Roll No: {scanResult.rollNumber || '–'} &bull; Lot: {scanResult.lotName || '–'}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '12px',
                    background: '#FFFFFF',
                    borderRadius: '12px',
                    padding: '14px 16px',
                    border: '1px solid #E2E8F0',
                  }}
                >
                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>College</span>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0F172A' }}>
                      {scanResult.college}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Department</span>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#0F172A' }}>
                      {scanResult.department || '–'}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Event / Competition</span>
                    <span style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--primary-blue, #1B54B5)' }}>
                      {scanResult.eventName}
                    </span>
                  </div>
                  <div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', display: 'block' }}>Verified By</span>
                    <span style={{ fontSize: '0.88rem', fontWeight: 600, color: '#475569' }}>
                      {scanResult.organizerName || scanResult.markedByOrganizerEmail || currentUser?.name}
                    </span>
                  </div>
                </div>
              </div>

              <div
                style={{
                  marginTop: '18px',
                  paddingTop: '14px',
                  borderTop: '1px solid rgba(0, 0, 0, 0.08)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <span style={{ fontSize: '0.75rem', color: '#64748B', fontFamily: 'monospace' }}>
                  TOKEN: {scanResult.token}
                </span>
                <button
                  type="button"
                  onClick={handleReadyForNextScan}
                  className="admin-primary-btn btn-sm-auto"
                  id="ready-next-scan-btn"
                  title="Click to reset scanner and scan the next attendee"
                  style={{
                    background: 'linear-gradient(135deg, #059669, #10B981)',
                    boxShadow: '0 4px 12px rgba(16, 185, 129, 0.28)',
                    padding: '7px 16px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <FiRefreshCw size={13} />
                  <span>Ready for Next Scan &rarr;</span>
                </button>
              </div>
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                background: '#F8FAFC',
                border: '1.5px dashed #CBD5E1',
                borderRadius: '16px',
                padding: '36px 20px',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                textAlign: 'center',
                color: '#64748B',
              }}
            >
              <div
                style={{
                  width: '64px',
                  height: '64px',
                  borderRadius: '50%',
                  background: 'rgba(27, 84, 181, 0.08)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '16px',
                  color: 'var(--primary-blue, #1B54B5)',
                }}
              >
                <FiUserCheck size={32} />
              </div>
              <h4 style={{ color: 'var(--text-primary, #0F172A)', fontSize: '1.05rem', fontWeight: 700, margin: '0 0 6px' }}>
                Awaiting Next Scan
              </h4>
              <p style={{ margin: 0, fontSize: '0.85rem', maxWidth: '300px', color: '#64748B' }}>
                Hold the student's registration QR code in front of the camera to verify their identity.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Attendance List & Filtering Section ── */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E2E8F0',
          borderRadius: '20px',
          padding: '24px',
          boxShadow: '0 8px 24px rgba(27, 84, 181, 0.06)',
        }}
      >
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '16px',
            marginBottom: '20px',
          }}
        >
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '0 0 4px', color: 'var(--text-primary, #0F172A)' }}>
              Attendance Roster
            </h3>
            <p style={{ margin: 0, fontSize: '0.85rem', color: '#64748B' }}>
              All participants registered for your assigned events
            </p>
          </div>

          <button
            type="button"
            onClick={() => loadAttendance(selectedEventId, search, statusFilter)}
            disabled={loadingList}
            id="refresh-attendance-btn"
            style={{
              background: '#FFFFFF',
              border: '1px solid #CBD5E1',
              color: 'var(--primary-blue, #1B54B5)',
              padding: '8px 16px',
              borderRadius: '8px',
              fontSize: '0.85rem',
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
            }}
          >
            <FiRefreshCw size={14} className={loadingList ? 'spin-icon' : ''} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Filters Bar */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '12px',
            alignItems: 'center',
            marginBottom: '20px',
          }}
        >
          {/* Event Selector */}
          <div style={{ minWidth: '220px', flex: '1 1 220px' }}>
            <select
              value={selectedEventId}
              onChange={(e) => setSelectedEventId(e.target.value)}
              id="event-filter-select"
              style={{
                width: '100%',
                background: '#FFFFFF',
                border: '1.5px solid #CBD5E1',
                borderRadius: '8px',
                padding: '9px 12px',
                color: '#0F172A',
                fontSize: '0.85rem',
                outline: 'none',
                fontWeight: 600,
              }}
            >
              <option value="ALL">All Assigned Events (Auto-Detect from QR Pass)</option>
              {events.map((ev) => (
                <option key={ev.id} value={String(ev.id)}>
                  {ev.name || ev.competitionName}
                </option>
              ))}
            </select>
          </div>

          {/* Search Box */}
          <form
            onSubmit={handleSearchSubmit}
            style={{ display: 'flex', flex: '2 1 280px', gap: '8px' }}
          >
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                placeholder="Search by student name, roll number, college..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                id="search-attendance-input"
                style={{
                  width: '100%',
                  background: '#FFFFFF',
                  border: '1.5px solid #CBD5E1',
                  borderRadius: '8px',
                  padding: '9px 12px 9px 36px',
                  color: '#0F172A',
                  fontSize: '0.85rem',
                  outline: 'none',
                }}
              />
              <FiSearch
                size={16}
                style={{
                  position: 'absolute',
                  left: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#94A3B8',
                }}
              />
            </div>
            <button
              type="submit"
              style={{
                background: 'var(--primary-blue, #1B54B5)',
                border: 'none',
                borderRadius: '8px',
                color: '#ffffff',
                padding: '9px 16px',
                fontSize: '0.85rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Search
            </button>
          </form>

          {/* Status Buttons */}
          <div style={{ display: 'flex', gap: '6px' }}>
            {['ALL', 'PRESENT', 'PENDING'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                id={`status-filter-${st.toLowerCase()}-btn`}
                style={{
                  background: statusFilter === st ? 'var(--primary-blue, #1B54B5)' : '#FFFFFF',
                  color: statusFilter === st ? '#ffffff' : '#64748B',
                  border: '1px solid',
                  borderColor: statusFilter === st ? 'var(--primary-blue, #1B54B5)' : '#CBD5E1',
                  borderRadius: '8px',
                  padding: '8px 14px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                  textTransform: 'capitalize',
                }}
              >
                {st === 'ALL' ? 'All' : st === 'PRESENT' ? 'Present' : 'Pending'}
              </button>
            ))}
          </div>
        </div>

        {/* Table View */}
        <div style={{ overflowX: 'auto', borderRadius: '12px', border: '1px solid #E2E8F0' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              textAlign: 'left',
              fontSize: '0.88rem',
            }}
          >
            <thead>
              <tr style={{ background: '#F8FAFC', borderBottom: '1px solid #E2E8F0' }}>
                <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Student &amp; College</th>
                <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Roll &amp; Lot</th>
                <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Competition</th>
                <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Status</th>
                <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700 }}>Scan Time</th>
                <th style={{ padding: '12px 16px', color: '#475569', fontWeight: 700, textAlign: 'center' }}>Pass QR</th>
              </tr>
            </thead>
            <tbody>
              {loadingList ? (
                <tr>
                  <td colSpan="6" style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                    Loading participant attendance records...
                  </td>
                </tr>
              ) : attendanceSummary.records && attendanceSummary.records.length > 0 ? (
                attendanceSummary.records.map((r) => {
                  const isPresent = (r.attendanceStatus || '').toUpperCase() === 'PRESENT';
                  return (
                    <tr
                      key={r.id || r.token}
                      style={{
                        borderBottom: '1px solid #F1F5F9',
                        background: isPresent ? 'rgba(16, 185, 129, 0.04)' : '#FFFFFF',
                      }}
                    >
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary, #0F172A)' }}>{r.studentName}</div>
                        <div style={{ fontSize: '0.8rem', color: '#64748B' }}>{r.college}</div>
                      </td>

                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ color: 'var(--primary-blue, #1B54B5)', fontWeight: 600 }}>{r.rollNumber || '–'}</div>
                        <div style={{ fontSize: '0.78rem', color: '#64748B' }}>Lot: {r.lotName || '–'}</div>
                      </td>

                      <td style={{ padding: '14px 16px', color: '#0F172A', fontWeight: 600 }}>
                        {r.eventName}
                      </td>

                      <td style={{ padding: '14px 16px' }}>
                        {isPresent ? (
                          <span
                            style={{
                              background: 'rgba(16, 185, 129, 0.12)',
                              color: '#059669',
                              border: '1px solid rgba(16, 185, 129, 0.3)',
                              padding: '4px 10px',
                              borderRadius: '12px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <FiCheckCircle size={12} /> Present
                          </span>
                        ) : (
                          <span
                            style={{
                              background: 'rgba(245, 158, 11, 0.12)',
                              color: '#D97706',
                              border: '1px solid rgba(245, 158, 11, 0.3)',
                              padding: '4px 10px',
                              borderRadius: '12px',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                            }}
                          >
                            <FiClock size={12} /> Pending
                          </span>
                        )}
                      </td>

                      <td style={{ padding: '14px 16px', color: '#64748B', fontSize: '0.82rem' }}>
                        {r.formattedAttendanceTime || '–'}
                      </td>

                      <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => setPreviewToken(r)}
                          style={{
                            background: '#FFFFFF',
                            border: '1px solid #CBD5E1',
                            color: 'var(--primary-blue, #1B54B5)',
                            borderRadius: '8px',
                            padding: '6px 12px',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            cursor: 'pointer',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                          }}
                        >
                          View Pass
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="6" style={{ padding: '40px', textAlign: 'center', color: '#64748B' }}>
                    No participant attendance records found matching current filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── QR Pass Preview Modal ── */}
      {previewToken && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(6px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100,
            padding: '20px',
          }}
          onClick={() => setPreviewToken(null)}
        >
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #E2E8F0',
              borderRadius: '20px',
              padding: '28px',
              maxWidth: '380px',
              width: '100%',
              textAlign: 'center',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setPreviewToken(null)}
              style={{
                position: 'absolute',
                top: '16px',
                right: '16px',
                background: 'transparent',
                border: 'none',
                color: '#64748B',
                fontSize: '20px',
                cursor: 'pointer',
              }}
            >
              <FiX />
            </button>

            <span
              style={{
                display: 'inline-block',
                background: 'rgba(27, 84, 181, 0.1)',
                color: 'var(--primary-blue, #1B54B5)',
                padding: '3px 12px',
                borderRadius: '12px',
                fontSize: '0.75rem',
                fontWeight: 700,
                textTransform: 'uppercase',
                marginBottom: '10px',
              }}
            >
              Participant Pass
            </span>

            <h3 style={{ margin: '0 0 4px', fontSize: '1.25rem', color: 'var(--text-primary, #0F172A)', fontWeight: 800 }}>
              {previewToken.studentName}
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: '0.85rem', color: '#64748B' }}>
              {previewToken.eventName} &bull; {previewToken.college}
            </p>

            <div
              style={{
                background: '#FFFFFF',
                padding: '16px',
                borderRadius: '16px',
                display: 'inline-block',
                border: '1px solid #E2E8F0',
                boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
                marginBottom: '16px',
              }}
            >
              <img
                src={attendanceService.getQrCodeUrl(previewToken.token)}
                alt="QR Code Pass"
                width="200"
                height="200"
                style={{ display: 'block' }}
              />
            </div>

            <div style={{ fontFamily: 'monospace', fontSize: '0.75rem', color: 'var(--primary-blue, #1B54B5)', marginBottom: '16px', fontWeight: 600 }}>
              TOKEN: {previewToken.token}
            </div>

            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center', flexWrap: 'wrap' }}>
              <a
                href={attendanceService.getQrCodeUrl(previewToken.token)}
                download={`qr-${previewToken.studentName}-${previewToken.token}.png`}
                target="_blank"
                rel="noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'var(--primary-blue, #1B54B5)',
                  color: '#ffffff',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                }}
              >
                <FiDownload size={16} />
                <span>Download QR Pass</span>
              </a>

              <button
                type="button"
                onClick={() => handleEmailQrPass(previewToken)}
                disabled={isEmailingQr}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  color: '#ffffff',
                  border: 'none',
                  padding: '9px 18px',
                  borderRadius: '8px',
                  fontSize: '0.85rem',
                  fontWeight: 600,
                  cursor: isEmailingQr ? 'not-allowed' : 'pointer',
                  opacity: isEmailingQr ? 0.7 : 1,
                }}
              >
                {isEmailingQr ? (
                  <>
                    <FiRefreshCw size={16} className="spin-icon" />
                    <span>Sending Email...</span>
                  </>
                ) : (
                  <>
                    <FiMail size={16} />
                    <span>Email QR Pass</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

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

export default OrganizerAttendance;
