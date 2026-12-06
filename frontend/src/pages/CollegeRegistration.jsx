import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiUser,
  FiMail,
  FiPhone,
  FiBookOpen,
  FiBriefcase,
  FiUsers,
  FiArrowRight,
  FiCheckCircle,
  FiLoader,
} from 'react-icons/fi';
import userService from '../services/userService';
import { useEventConfig } from '../context/EventConfigContext';
import {
  isValidEmail,
  isValidCollegeOrDepartmentName,
  isValidPersonName,
} from '../utils/validation';
import Alert from '../components/Alert';
import '../styles/dashboard.css';

const CollegeRegistration = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState(() => {
    const cached = sessionStorage.getItem('college_registration_data');
    if (cached) {
      try {
        const parsed = JSON.parse(cached);
        return {
          collegeName: parsed.collegeName || '',
          departmentName: parsed.departmentName || '',
          leaderName: parsed.leaderName || '',
          leaderEmail: parsed.leaderEmail || '',
          leaderPhone: parsed.leaderPhone || '',
          studentCount: parsed.studentCount ? String(parsed.studentCount) : '',
          vegCount: parsed.vegCount !== undefined ? String(parsed.vegCount) : '',
          nonVegCount: parsed.nonVegCount !== undefined ? String(parsed.nonVegCount) : '',
        };
      } catch (e) {}
    }
    return {
      collegeName: '',
      departmentName: '',
      leaderName: '',
      leaderEmail: '',
      leaderPhone: '',
      studentCount: '',
      vegCount: '',
      nonVegCount: '',
    };
  });

  const [formErrors, setFormErrors] = useState({});
  const [alertMsg, setAlertMsg] = useState({ type: '', text: '' });
  const [checkingEmail, setCheckingEmail] = useState(false);
  const [checkingCollege, setCheckingCollege] = useState(false);
  const { eventName } = useEventConfig();

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (name === 'vegCount' || name === 'nonVegCount' || name === 'studentCount') {
      setFormErrors((prev) => ({ ...prev, foodCountMismatch: '' }));
    }
  };

  const validate = () => {
    const errors = {};

    if (!isValidCollegeOrDepartmentName(formData.collegeName)) {
      errors.collegeName = 'Please enter a valid college name.';
    }

    if (!isValidCollegeOrDepartmentName(formData.departmentName)) {
      errors.departmentName = 'Please enter a valid department name.';
    }

    if (!isValidPersonName(formData.leaderName)) {
      errors.leaderName = 'Please enter a valid leader name.';
    }

    if (!formData.leaderEmail.trim()) {
      errors.leaderEmail = 'Leader Email is required';
    } else if (!isValidEmail(formData.leaderEmail)) {
      errors.leaderEmail = 'Please enter a valid email address.';
    }

    const phoneDigits = formData.leaderPhone.replace(/\D/g, '');
    if (!formData.leaderPhone.trim()) {
      errors.leaderPhone = 'Leader Phone is required';
    } else if (phoneDigits.length !== 10) {
      errors.leaderPhone = 'Leader Phone must be exactly 10 digits';
    }

    const totalStudents = Number(formData.studentCount);
    if (!formData.studentCount || isNaN(totalStudents) || totalStudents <= 0) {
      errors.studentCount = 'Number of Students Participating must be at least 1';
    }

    const veg = formData.vegCount === '' ? NaN : Number(formData.vegCount);
    if (isNaN(veg) || veg < 0) {
      errors.vegCount = 'Veg Count cannot be negative';
    }

    const nonVeg = formData.nonVegCount === '' ? NaN : Number(formData.nonVegCount);
    if (isNaN(nonVeg) || nonVeg < 0) {
      errors.nonVegCount = 'Non-Veg Count cannot be negative';
    }

    // Veg Count + Non-Veg Count should equal Number of Students Participating (including the leader)
    if (!isNaN(totalStudents) && totalStudents > 0 && !isNaN(veg) && !isNaN(nonVeg)) {
      if (veg + nonVeg !== totalStudents) {
        errors.foodCountMismatch = `Veg Count (${veg}) + Non-Veg Count (${nonVeg}) = ${veg + nonVeg}, which must equal Number of Students Participating (${totalStudents}) including the leader. (Example: 5 participants = Veg 3 + Non-Veg 2).`;
      }
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = async (e) => {
    e.preventDefault();
    if (!validate()) {
      setAlertMsg({
        type: 'error',
        text: 'Please correct the highlighted errors before proceeding.',
      });
      return;
    }

    // Preserve existing College Registration ID if available, or generate a fresh unique one
    const existingCache = sessionStorage.getItem('college_registration_data');
    let regId = null;
    if (existingCache) {
      try {
        const parsed = JSON.parse(existingCache);
        if (parsed.collegeRegistrationId) {
          regId = parsed.collegeRegistrationId;
        }
      } catch (err) {}
    }
    if (!regId) {
      regId = `CR-2026-${Math.floor(10000 + Math.random() * 90000)}`;
    }

    // Check duplicate college name in backend database
    setCheckingCollege(true);
    setAlertMsg({ type: '', text: '' });
    try {
      await userService.checkCollegeAvailability(formData.collegeName.trim(), regId);
    } catch (err) {
      setCheckingCollege(false);
      const errorMsg =
        err.response?.data?.message ||
        'This college is already registered.';
      setFormErrors((prev) => ({ ...prev, collegeName: errorMsg }));
      setAlertMsg({
        type: 'error',
        text: errorMsg,
      });
      return;
    }
    setCheckingCollege(false);

    // Check duplicate leader email in backend database
    setCheckingEmail(true);
    try {
      await userService.checkEmailAvailability(formData.leaderEmail.trim(), regId);
    } catch (err) {
      setCheckingEmail(false);
      const errorMsg =
        err.response?.data?.message ||
        'Leader Email is already registered in the system. Please use a different Gmail address.';
      setFormErrors((prev) => ({ ...prev, leaderEmail: errorMsg }));
      setAlertMsg({
        type: 'error',
        text: errorMsg,
      });
      return;
    }
    setCheckingEmail(false);

    const collegeData = {
      collegeRegistrationId: regId,
      collegeName: formData.collegeName.trim(),
      departmentName: formData.departmentName.trim(),
      leaderName: formData.leaderName.trim(),
      leaderEmail: formData.leaderEmail.trim(),
      leaderPhone: formData.leaderPhone.trim().replace(/\D/g, ''),
      studentCount: Number(formData.studentCount),
      vegCount: Number(formData.vegCount),
      nonVegCount: Number(formData.nonVegCount),
      festName: eventName,
    };

    // Store in session for persistence
    sessionStorage.setItem('college_registration_data', JSON.stringify(collegeData));
    navigate('/student-registration', { state: { collegeData } });
  };


  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-canvas)', color: 'var(--text-primary)', padding: '32px 20px 60px 20px' }}>
      <div style={{ maxWidth: '820px', margin: '0 auto' }}>
        {/* Navigation Bar */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px' }}>
          <button
            onClick={() => navigate('/events')}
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
            <span>Back to Event List</span>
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
            Step 1: College Registration
          </div>
        </div>

        {/* Existing Active Registration Notice */}
        {localStorage.getItem('registered_college_id') && (
          <div
            style={{
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              borderRadius: 'var(--radius-lg)',
              padding: '14px 20px',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <FiCheckCircle size={22} color="#059669" />
              <div>
                <strong style={{ color: '#065F46', fontSize: '0.92rem' }}>
                  Active Registration Found: {localStorage.getItem('registered_college_id')}
                </strong>
                <div style={{ color: '#047857', fontSize: '0.8rem' }}>
                  Your college delegation has already registered. You can view your team passes and event reminder below, or fill this form to register an additional college.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/registration-success')}
              style={{
                background: 'linear-gradient(135deg, #10B981, #059669)',
                border: 'none',
                color: '#ffffff',
                padding: '8px 16px',
                borderRadius: '8px',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
              }}
            >
              <span>View Registration Summary</span>
              <FiArrowRight size={14} />
            </button>
          </div>
        )}

        {alertMsg.text && (
          <div style={{ marginBottom: '20px' }}>
            <Alert
              type={alertMsg.type}
              message={alertMsg.text}
              onClose={() => setAlertMsg({ type: '', text: '' })}
            />
          </div>
        )}

        {/* College Registration Form Card */}
        <div
          style={{
            background: 'var(--white)',
            border: '1px solid var(--border-light)',
            borderRadius: 'var(--radius-2xl)',
            padding: '36px 32px',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {/* Fest Registration Notice */}
          <div
            style={{
              background: 'linear-gradient(135deg, #E8EEFB 0%, #F0F4FC 100%)',
              border: '1px solid var(--border-blue)',
              borderRadius: 'var(--radius-lg)',
              padding: '16px 20px',
              marginBottom: '28px',
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
            }}
          >
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: 'var(--gradient-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--white)',
                fontSize: '1.3rem',
                flexShrink: 0,
                boxShadow: '0 4px 12px rgba(27, 84, 181, 0.25)',
              }}
            >
              🎓
            </div>
            <div>
              <div style={{ fontSize: '0.76rem', color: 'var(--primary-blue)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
                Intercollegiate Fest 2026
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--text-primary)' }}>
                You are registering for: <span style={{ color: 'var(--primary-blue)' }}>{eventName}</span>
              </div>
            </div>
          </div>

          <div style={{ borderBottom: '1px solid var(--border-light)', paddingBottom: '16px', marginBottom: '24px' }}>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
              College Registration Details
            </h1>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-secondary)', margin: 0 }}>
              Enter institution details and delegation counts for {eventName}.
            </p>
          </div>

          <form onSubmit={handleNext} noValidate>
            {/* 1. College Name */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="collegeName">
                College Name *
              </label>
              <div className="field-input-box">
                <FiBookOpen className="field-icon" />
                <input
                  id="collegeName"
                  type="text"
                  name="collegeName"
                  placeholder="Enter college / institution name"
                  className={`field-input ${formErrors.collegeName ? 'input-invalid' : ''}`}
                  value={formData.collegeName}
                  onChange={handleChange}
                />
              </div>
              {formErrors.collegeName && <span className="field-error-msg">{formErrors.collegeName}</span>}
            </div>

            {/* 2. Department Name */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="departmentName">
                Department Name *
              </label>
              <div className="field-input-box">
                <FiBriefcase className="field-icon" />
                <input
                  id="departmentName"
                  type="text"
                  name="departmentName"
                  placeholder="e.g. Computer Science & Engineering"
                  className={`field-input ${formErrors.departmentName ? 'input-invalid' : ''}`}
                  value={formData.departmentName}
                  onChange={handleChange}
                />
              </div>
              {formErrors.departmentName && <span className="field-error-msg">{formErrors.departmentName}</span>}
            </div>

            {/* 3. Leader Name */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="leaderName">
                Leader Name *
              </label>
              <div className="field-input-box">
                <FiUser className="field-icon" />
                <input
                  id="leaderName"
                  type="text"
                  name="leaderName"
                  placeholder="Enter delegation leader name"
                  className={`field-input ${formErrors.leaderName ? 'input-invalid' : ''}`}
                  value={formData.leaderName}
                  onChange={handleChange}
                />
              </div>
              {formErrors.leaderName && <span className="field-error-msg">{formErrors.leaderName}</span>}
            </div>

            {/* 4. Leader Email & 5. Leader Phone Number (2 columns) */}
            <div className="form-row-2col">
              <div className="form-field-group">
                <label className="field-label" htmlFor="leaderEmail">
                  Leader Email *
                </label>
                <div className="field-input-box">
                  <FiMail className="field-icon" />
                  <input
                    id="leaderEmail"
                    type="email"
                    name="leaderEmail"
                    placeholder="leader@college.edu"
                    className={`field-input ${formErrors.leaderEmail ? 'input-invalid' : ''}`}
                    value={formData.leaderEmail}
                    onChange={handleChange}
                  />
                </div>
                {formErrors.leaderEmail && <span className="field-error-msg">{formErrors.leaderEmail}</span>}
              </div>

              <div className="form-field-group">
                <label className="field-label" htmlFor="leaderPhone">
                  Leader Phone Number * (10 digits)
                </label>
                <div className="field-input-box">
                  <FiPhone className="field-icon" />
                  <input
                    id="leaderPhone"
                    type="tel"
                    name="leaderPhone"
                    maxLength={10}
                    placeholder="10-digit mobile number"
                    className={`field-input ${formErrors.leaderPhone ? 'input-invalid' : ''}`}
                    value={formData.leaderPhone}
                    onChange={handleChange}
                  />
                </div>
                {formErrors.leaderPhone && <span className="field-error-msg">{formErrors.leaderPhone}</span>}
              </div>
            </div>

            {/* 6. Number of Students Participating */}
            <div className="form-field-group">
              <label className="field-label" htmlFor="studentCount">
                Number of Students Participating *
              </label>
              <div className="field-input-box">
                <FiUsers className="field-icon" />
                <input
                  id="studentCount"
                  type="number"
                  name="studentCount"
                  min="1"
                  placeholder="e.g. 4"
                  className={`field-input ${formErrors.studentCount ? 'input-invalid' : ''}`}
                  value={formData.studentCount}
                  onChange={handleChange}
                />
              </div>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '6px' }}>
                Includes the leader. (e.g. 4 students participating = 1 leader + 3 other students). Veg Count + Non-Veg Count must equal this number.
              </div>
              {formErrors.studentCount && <span className="field-error-msg">{formErrors.studentCount}</span>}
            </div>

            {/* 7. Veg Count & 8. Non-Veg Count (2 columns) */}
            <div className="form-row-2col">
              <div className="form-field-group">
                <label className="field-label" htmlFor="vegCount">
                  Veg Food Count *
                </label>
                <div className="field-input-box">
                  <span style={{ position: 'absolute', left: '14px', fontSize: '1rem' }}>🥗</span>
                  <input
                    id="vegCount"
                    type="number"
                    name="vegCount"
                    min="0"
                    placeholder="0"
                    className={`field-input ${formErrors.vegCount ? 'input-invalid' : ''}`}
                    value={formData.vegCount}
                    onChange={handleChange}
                  />
                </div>
                {formErrors.vegCount && <span className="field-error-msg">{formErrors.vegCount}</span>}
              </div>

              <div className="form-field-group">
                <label className="field-label" htmlFor="nonVegCount">
                  Non-Veg Food Count *
                </label>
                <div className="field-input-box">
                  <span style={{ position: 'absolute', left: '14px', fontSize: '1rem' }}>🍗</span>
                  <input
                    id="nonVegCount"
                    type="number"
                    name="nonVegCount"
                    min="0"
                    placeholder="0"
                    className={`field-input ${formErrors.nonVegCount ? 'input-invalid' : ''}`}
                    value={formData.nonVegCount}
                    onChange={handleChange}
                  />
                </div>
                {formErrors.nonVegCount && <span className="field-error-msg">{formErrors.nonVegCount}</span>}
              </div>
            </div>

            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
              Veg Count + Non-Veg Count must equal total participating students.
            </div>

            {/* Veg + Non-Veg Count Mismatch Error */}
            {formErrors.foodCountMismatch && (
              <div
                style={{
                  background: 'var(--error-bg)',
                  border: '1px solid var(--error-border)',
                  borderRadius: 'var(--radius-md)',
                  padding: '10px 14px',
                  color: 'var(--error-text)',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  marginBottom: '20px',
                }}
              >
                ⚠️ {formErrors.foodCountMismatch}
              </div>
            )}

            {/* Action Buttons */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', marginTop: '24px' }}>
              <button
                type="button"
                onClick={() => navigate('/events')}
                className="btn-secondary"
              >
                Cancel
              </button>

              <button
                type="submit"
                id="student-registration-btn"
                disabled={checkingEmail || checkingCollege}
                className="submit-btn"
                style={{ padding: '12px 32px' }}
              >
                {checkingCollege ? (
                  <>
                    <FiLoader className="spin-icon" size={18} />
                    <span>Checking College...</span>
                  </>
                ) : checkingEmail ? (
                  <>
                    <FiLoader className="spin-icon" size={18} />
                    <span>Verifying Email...</span>
                  </>
                ) : (
                  <>
                    <span>Student Registration</span>
                    <FiArrowRight size={18} />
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

export default CollegeRegistration;
