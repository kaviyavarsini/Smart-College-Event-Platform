import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  FiArrowLeft,
  FiUser,
  FiMail,
  FiCheckCircle,
  FiUsers,
  FiLoader,
  FiLock,
  FiPhone,
  FiBook,
} from 'react-icons/fi';
import userService from '../services/userService';
import { isValidEmail, isValidPersonName } from '../utils/validation';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const StudentRegistration = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Retrieve college info from state or sessionStorage
  const [collegeData, setCollegeData] = useState(() => {
    if (location.state?.collegeData) return location.state.collegeData;
    const cached = sessionStorage.getItem('college_registration_data');
    return cached ? JSON.parse(cached) : null;
  });

  // Total students count from college registration (includes leader)
  const totalCount = Number(collegeData?.studentCount) || 1;
  const additionalCount = Math.max(0, totalCount - 1);

  const [additionalStudents, setAdditionalStudents] = useState(() => {
    const cachedStudents = sessionStorage.getItem('college_students_data');
    if (cachedStudents) {
      try {
        const parsed = JSON.parse(cachedStudents);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const leaderEmail = collegeData?.leaderEmail ? collegeData.leaderEmail.trim().toLowerCase() : '';
          const nonLeader = parsed.filter(
            (s) => !leaderEmail || (s.email && s.email.trim().toLowerCase() !== leaderEmail)
          );
          if (nonLeader.length > 0) {
            return nonLeader.slice(0, additionalCount).map((s, idx) => ({
              id: s.id || undefined,
              name: s.studentName || s.name || '',
              email: s.email || '',
              rollNumber: s.rollNumber || `S${idx + 2}`,
              competition: s.competition || 'Unassigned',
            }));
          }
        }
      } catch (e) {}
    }
    return Array.from({ length: additionalCount }, (_, idx) => ({
      name: '',
      email: '',
      rollNumber: `S${idx + 2}`,
      competition: 'Unassigned',
    }));
  });

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    const rawCount = Number(collegeData?.studentCount);
    const total = !isNaN(rawCount) && rawCount > 0 ? rawCount : 1;
    const needed = Math.max(0, total - 1);

    if (additionalStudents.length !== needed) {
      const updatedList = Array.from({ length: needed }, (_, idx) => {
        const existing = additionalStudents[idx];
        return {
          id: existing?.id || undefined,
          name: existing?.name || '',
          email: existing?.email || '',
          rollNumber: existing?.rollNumber || `S${idx + 2}`,
          competition: existing?.competition || 'Unassigned',
        };
      });
      setAdditionalStudents(updatedList);
    }
  }, [collegeData]);

  const handleStudentChange = (idx, field, value) => {
    setAdditionalStudents((prev) => {
      const updated = [...prev];
      updated[idx] = { ...updated[idx], [field]: value };
      return updated;
    });

    if (errors[`${field}_${idx}`]) {
      setErrors((prev) => ({ ...prev, [`${field}_${idx}`]: '' }));
    }
  };

  const validate = () => {
    const newErrors = {};
    const seenEmails = new Map();
    const leaderEmail = collegeData?.leaderEmail ? collegeData.leaderEmail.trim().toLowerCase() : '';

    additionalStudents.forEach((st, idx) => {
      if (!isValidPersonName(st.name)) {
        newErrors[`name_${idx}`] = 'Please enter a valid student name.';
      }
      if (!st.email.trim()) {
        newErrors[`email_${idx}`] = `Student ${idx + 1} Email is required`;
      } else if (!isValidEmail(st.email)) {
        newErrors[`email_${idx}`] = 'Please enter a valid email address.';
      } else {
        const cleanEmail = st.email.trim().toLowerCase();
        if (cleanEmail === leaderEmail) {
          newErrors[`email_${idx}`] = `Email '${st.email.trim()}' is already registered as the Delegation Leader's email. Please use a unique email address for this student.`;
        } else if (seenEmails.has(cleanEmail)) {
          const prevIdx = seenEmails.get(cleanEmail);
          newErrors[`email_${idx}`] = `Duplicate email: already entered for Student ${prevIdx + 1}`;
          if (!newErrors[`email_${prevIdx}`]) {
            newErrors[`email_${prevIdx}`] = `Duplicate email: also entered for Student ${idx + 1}`;
          }
        } else {
          seenEmails.set(cleanEmail, idx);
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      setAlertMsg({
        type: 'error',
        text: 'Please correct the highlighted errors before proceeding. All student emails must be valid and unique.',
      });
      return;
    }

    if (!collegeData || !collegeData.collegeName) {
      setAlertMsg({
        type: 'error',
        text: 'College registration details missing. Please return to step 1.',
      });
      return;
    }

    setSaving(true);
    setAlertMsg({ type: '', text: '' });

    try {
      const collegeRegistrationId =
        collegeData.collegeRegistrationId ||
        `CR-2026-${Math.floor(10000 + Math.random() * 90000)}`;
      const updatedCollegeData = { ...collegeData, collegeRegistrationId };

      // Find existing saved leader ID and competition if available
      let leaderId = undefined;
      let leaderComp = 'Unassigned';
      const cached = sessionStorage.getItem('college_students_data');
      if (cached && collegeData?.leaderEmail) {
        try {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed)) {
            const found = parsed.find(
              (s) => s.email && s.email.toLowerCase() === collegeData.leaderEmail.toLowerCase()
            );
            if (found) {
              if (found.id) leaderId = found.id;
              if (found.competition) leaderComp = found.competition;
            }
          }
        } catch (e) {}
      }

      // 1. Leader participant (included from college-registration)
      const leaderPayload = {
        id: leaderId,
        studentName: collegeData.leaderName.trim(),
        email: collegeData.leaderEmail.trim(),
        collegeRegistrationId,
        college: updatedCollegeData.collegeName,
        department: updatedCollegeData.departmentName,
        phone: updatedCollegeData.leaderPhone || '',
        rollNumber: 'Leader',
        year: 'I',
        competition: leaderComp,
        foodType: (updatedCollegeData.vegCount > 0) ? 'VEG' : 'NON_VEG',
        registrationFee: 200.0,
      };

      // 2. Additional students (Number of Students Participating - 1)
      const additionalPayload = additionalStudents.map((st, idx) => ({
        id: st.id || undefined,
        studentName: st.name.trim(),
        email: st.email.trim(),
        collegeRegistrationId,
        college: updatedCollegeData.collegeName,
        department: updatedCollegeData.departmentName,
        phone: updatedCollegeData.leaderPhone || '',
        rollNumber: st.rollNumber || `S${idx + 2}`,
        year: 'I',
        competition: st.competition || 'Unassigned',
        foodType: (idx + 1 < (updatedCollegeData.vegCount || 0)) ? 'VEG' : 'NON_VEG',
        registrationFee: 200.0,
      }));

      // Full delegation includes Leader + all registered students
      const fullBatchPayload = [leaderPayload, ...additionalPayload];

      const savedStudents = await userService.registerBatchStudents(fullBatchPayload);
      setSubmitted(true);

      // Save to sessionStorage
      sessionStorage.setItem('college_registration_data', JSON.stringify(updatedCollegeData));
      sessionStorage.setItem('college_students_data', JSON.stringify(savedStudents));

      setAlertMsg({
        type: 'success',
        text: `Saved all ${savedStudents.length} participants (Leader + ${additionalStudents.length} students) under Registration ID ${collegeRegistrationId}! Redirecting to Event Assignment...`,
      });

      setTimeout(() => {
        navigate('/event-assignment', {
          state: {
            collegeData: updatedCollegeData,
            students: savedStudents,
          },
        });
      }, 700);
    } catch (err) {
      console.error('Error saving student batch:', err);
      const errDetail =
        err.response?.data?.message || err.message || 'Failed to save student registrations.';
      setAlertMsg({
        type: 'error',
        text: errDetail,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', color: 'var(--text-primary)', padding: '32px 20px 60px 20px' }}>
      <div style={{ maxWidth: '860px', margin: '0 auto' }}>
        {/* Navigation Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <button
            onClick={() => navigate('/college-registration')}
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
            <span>Back to College Registration</span>
          </button>

          <div
            style={{
              fontSize: '0.82rem',
              color: 'var(--primary-blue)',
              background: '#E8EEFB',
              border: '1px solid var(--border-blue)',
              borderRadius: '9999px',
              padding: '5px 16px',
              fontWeight: 700,
            }}
          >
            Step 2: Student Registration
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

        {/* ── College & Leader Info — READ ONLY ── */}
        {collegeData && (
          <div
            style={{
              background: 'var(--white)',
              border: '1px solid var(--border-blue)',
              borderRadius: 'var(--radius-xl)',
              padding: '24px 28px',
              marginBottom: '26px',
              boxShadow: 'var(--shadow-sm)',
            }}
          >
            {/* Header row */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '18px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <FiLock size={15} color="var(--primary-blue)" />
                <span style={{ fontSize: '0.82rem', color: 'var(--primary-blue)', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Institution &amp; Leader Info (Read-Only)
                </span>
                {collegeData.collegeRegistrationId && (
                  <span style={{ fontSize: '0.74rem', background: '#E8EEFB', border: '1px solid var(--border-blue)', color: 'var(--primary-blue)', padding: '2px 10px', borderRadius: '12px', fontWeight: 700 }}>
                    ID: {collegeData.collegeRegistrationId}
                  </span>
                )}
              </div>
              <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Locked from previous step
              </span>
            </div>

            {/* Read-only fields grid */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <FiBook size={12} /> College Name
                </div>
                <div style={{ background: '#F8FAFD', border: '1px solid #CBD5E1', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                  {collegeData.collegeName || '—'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                  Department
                </div>
                <div style={{ background: '#F8FAFD', border: '1px solid #CBD5E1', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                  {collegeData.departmentName || '—'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <FiUser size={12} /> Leader Name
                </div>
                <div style={{ background: '#F8FAFD', border: '1px solid #CBD5E1', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                  {collegeData.leaderName || '—'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <FiMail size={12} /> Leader Email
                </div>
                <div style={{ background: '#F8FAFD', border: '1px solid #CBD5E1', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600, wordBreak: 'break-all' }}>
                  {collegeData.leaderEmail || '—'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <FiPhone size={12} /> Leader Phone
                </div>
                <div style={{ background: '#F8FAFD', border: '1px solid #CBD5E1', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                  {collegeData.leaderPhone || '—'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <FiUsers size={12} /> Total Students
                </div>
                <div style={{ background: '#F8FAFD', border: '1px solid #CBD5E1', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 700 }}>
                  {collegeData.studentCount ?? '—'}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                  🥗 Veg Count
                </div>
                <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: '#059669', fontWeight: 700 }}>
                  {collegeData.vegCount ?? 0}
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 700, textTransform: 'uppercase', marginBottom: '4px' }}>
                  🍗 Non-Veg Count
                </div>
                <div style={{ background: '#FEF2F2', border: '1px solid #FECACA', borderRadius: 'var(--radius-md)', padding: '9px 13px', fontSize: '0.9rem', color: '#DC2626', fontWeight: 700 }}>
                  {collegeData.nonVegCount ?? 0}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Student Registration Form Card */}
        <div
          style={{
            background: 'var(--white)',
            border: '1px solid var(--border-light)',
            borderRadius: 'var(--radius-2xl)',
            padding: '36px 32px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '16px', marginBottom: '24px' }}>
            <h1 style={{ fontSize: '1.6rem', fontWeight: 800, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
              Student Registration
            </h1>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', margin: 0 }}>
              The delegation leader (<strong>{collegeData?.leaderName}</strong>) is already recorded as Participant 1.
              {additionalCount > 0
                ? ` Please enter Name and Email for the remaining ${additionalCount} student${additionalCount > 1 ? 's' : ''}.`
                : ' No additional students need to be registered.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            {additionalCount === 0 ? (
              <div
                style={{
                  background: '#E8EEFB',
                  border: '1px solid var(--border-blue)',
                  borderRadius: 'var(--radius-md)',
                  padding: '22px',
                  marginBottom: '20px',
                  color: 'var(--primary-blue)',
                  fontSize: '0.95rem',
                  lineHeight: '1.5',
                  fontWeight: 600,
                }}
              >
                Your delegation consists of <strong>1 participant (the Delegation Leader)</strong>. Leader details are already saved from College Registration. Click below to proceed to Event Assignment.
              </div>
            ) : (
              additionalStudents.map((st, idx) => (
                <div
                  key={idx}
                  style={{
                    background: '#F8FAFD',
                    border: '1px solid #CBD5E1',
                    borderRadius: 'var(--radius-lg)',
                    padding: '20px 22px',
                    marginBottom: '18px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                    <span style={{ fontSize: '0.95rem', fontWeight: 800, color: 'var(--primary-blue)' }}>
                      Student #{idx + 2}
                    </span>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                      Student {idx + 1} of {additionalCount}
                    </span>
                  </div>

                  {/* ONLY Student Name & Student Email */}
                  <div className="form-row-2col">
                    <div className="form-field-group">
                      <label className="field-label" htmlFor={`student-name-${idx}`}>
                        Student Name *
                      </label>
                      <div className="field-input-box">
                        <FiUser className="field-icon" />
                        <input
                          id={`student-name-${idx}`}
                          type="text"
                          className={`field-input ${errors[`name_${idx}`] ? 'input-invalid' : ''}`}
                          placeholder="Enter student full name"
                          value={st.name}
                          onChange={(e) => handleStudentChange(idx, 'name', e.target.value)}
                          disabled={submitted}
                        />
                      </div>
                      {errors[`name_${idx}`] && (
                        <span className="field-error-msg">{errors[`name_${idx}`]}</span>
                      )}
                    </div>

                    <div className="form-field-group">
                      <label className="field-label" htmlFor={`student-email-${idx}`}>
                        Student Email *
                      </label>
                      <div className="field-input-box">
                        <FiMail className="field-icon" />
                        <input
                          id={`student-email-${idx}`}
                          type="email"
                          className={`field-input ${errors[`email_${idx}`] ? 'input-invalid' : ''}`}
                          placeholder="student@college.edu"
                          value={st.email}
                          onChange={(e) => handleStudentChange(idx, 'email', e.target.value)}
                          disabled={submitted}
                        />
                      </div>
                      {errors[`email_${idx}`] && (
                        <span className="field-error-msg">{errors[`email_${idx}`]}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
              <button
                type="button"
                onClick={() => navigate('/college-registration')}
                className="btn-secondary"
              >
                Back
              </button>

              <button
                type="submit"
                id="submit-student-registration-btn"
                disabled={saving}
                className="submit-btn"
                style={{ padding: '12px 32px' }}
              >
                {saving ? (
                  <>
                    <FiLoader className="spin-icon" size={18} />
                    <span>Saving Students...</span>
                  </>
                ) : (
                  <>
                    <FiCheckCircle size={18} />
                    <span>Save Student Registration</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default StudentRegistration;
