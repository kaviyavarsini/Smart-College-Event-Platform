import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FiMail,
  FiLock,
  FiEye,
  FiEyeOff,
  FiArrowRight,
  FiLoader,
  FiShield,
} from 'react-icons/fi';
import authService from '../services/authService';
import Alert from '../components/Alert';
import '../styles/auth.css';

const OrganizerLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();

  // Step 1: credentials form | Step 2: OTP form
  const [step, setStep] = useState(1);
  const [submittedEmail, setSubmittedEmail] = useState('');

  const [formData, setFormData] = useState({ email: '', password: '' });
  const [otp, setOtp] = useState('');

  const [errors, setErrors] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (location.state?.successMsg) {
      setSuccessMessage(location.state.successMsg);
    }
  }, [location.state]);

  useEffect(() => {
    if (authService.isAuthenticated()) {
      const role = authService.getRole();
      navigate(role === 'ROLE_ORGANIZER' ? '/organizer/dashboard' : '/admin/dashboard', { replace: true });
    }
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (serverError) setServerError('');
  };

  const validateStep1 = () => {
    const newErrors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!emailRegex.test(formData.email.trim())) {
      newErrors.email = 'Please enter a valid email address';
    }
    if (!formData.password) {
      newErrors.password = 'Password is required';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Step 1: Send credentials, trigger OTP
  const handleCredentialsSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validateStep1()) return;

    setLoading(true);
    try {
      await authService.organizerSendLoginOtp({
        email: formData.email.trim(),
        password: formData.password,
      });
      setSubmittedEmail(formData.email.trim());
      setStep(2);
      setSuccessMessage('OTP sent to your email. Please check your inbox.');
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Invalid email or password. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP and login
  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    setSuccessMessage('');

    if (!otp.trim() || otp.trim().length < 6) {
      setErrors({ otp: 'Please enter the 6-digit OTP sent to your email.' });
      return;
    }

    setLoading(true);
    try {
      await authService.organizerVerifyLoginOtp({ email: submittedEmail, otp: otp.trim() });
      const destination = location.state?.from?.pathname || '/organizer/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Invalid or expired OTP. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page-wrapper">
      <div className="auth-bg-blob auth-bg-blob-1"></div>
      <div className="auth-bg-blob auth-bg-blob-2"></div>

      <div className="auth-card">
        <div className="auth-brand">
          <div className="brand-badge">
            <span className="brand-badge-dot" style={{ background: '#10b981' }}></span>
            ORGANIZER PORTAL
          </div>
          <h1 className="auth-title">Organizer Login</h1>
          <p className="auth-subtitle">
            {step === 1
              ? 'Enter your credentials to access the Organizer Portal'
              : `Enter the OTP sent to ${submittedEmail}`}
          </p>
        </div>

        {/* Step Indicator */}
        <div className="auth-step-progress auth-step-progress-2">
          <div className={`step-node ${step >= 1 ? 'active' : ''} ${step > 1 ? 'completed' : ''}`}>
            <span>1</span>
            <small>Credentials</small>
          </div>
          <div className={`step-line ${step >= 2 ? 'active' : ''}`}></div>
          <div className={`step-node ${step >= 2 ? 'active' : ''}`}>
            <span>2</span>
            <small>OTP Verify</small>
          </div>
        </div>

        {successMessage && <Alert type="success" message={successMessage} />}
        {serverError && <Alert type="error" message={serverError} />}



        {/* ── Step 1: Credentials ── */}
        {step === 1 && (
          <form onSubmit={handleCredentialsSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <div className="input-wrapper">
                <FiMail className="input-icon" />
                <input
                  type="email"
                  id="login-email"
                  name="email"
                  className={`form-input ${errors.email ? 'input-error' : ''}`}
                  placeholder="Enter email"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={loading}
                  autoComplete="email"
                />
              </div>
              {errors.email && <span className="field-error-text">{errors.email}</span>}
            </div>

            <div className="form-group">
              <div className="form-label-row">
                <label className="form-label" htmlFor="login-password">Password</label>
                <Link to="/organizer/forgot-password" className="forgot-password-link" id="forgot-password-link">
                  Forgot Password?
                </Link>
              </div>
              <div className="input-wrapper">
                <FiLock className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="login-password"
                  name="password"
                  className={`form-input has-toggle ${errors.password ? 'input-error' : ''}`}
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  disabled={loading}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex="-1"
                >
                  {showPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              {errors.password && <span className="field-error-text">{errors.password}</span>}
            </div>

            <button type="submit" className="submit-btn" id="login-submit-btn" disabled={loading}>
              {loading ? (
                <><FiLoader className="btn-spinner" /><span>Sending OTP...</span></>
              ) : (
                <><span>Continue</span><FiArrowRight /></>
              )}
            </button>
          </form>
        )}

        {/* ── Step 2: OTP Verification ── */}
        {step === 2 && (
          <form onSubmit={handleOtpSubmit} className="auth-form" noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="login-otp">
                <FiShield style={{ marginRight: 6, verticalAlign: 'middle' }} />
                Verification OTP
              </label>
              <div className="input-wrapper">
                <input
                  type="text"
                  id="login-otp"
                  name="otp"
                  className={`form-input ${errors.otp ? 'input-error' : ''}`}
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => { setOtp(e.target.value); setErrors({}); setServerError(''); }}
                  disabled={loading}
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                />
              </div>
              {errors.otp && <span className="field-error-text">{errors.otp}</span>}
              <div className="otp-expiry-row">
                <span>OTP expires in 5 minutes.</span>
                <button
                  type="button"
                  className="auth-text-btn"
                  onClick={() => { setStep(1); setOtp(''); setServerError(''); setSuccessMessage(''); }}
                >
                  Go back
                </button>
              </div>
            </div>

            <button type="submit" className="submit-btn" id="otp-submit-btn" disabled={loading}>
              {loading ? (
                <><FiLoader className="btn-spinner" /><span>Verifying...</span></>
              ) : (
                <><FiShield /><span>Verify & Login</span></>
              )}
            </button>
          </form>
        )}

        <div className="auth-footer">
          New organizer?{' '}
          <Link to="/organizer/register" className="auth-footer-link" id="go-to-org-register">
            Register Here
          </Link>
        </div>
        <div className="auth-footer" style={{ marginTop: 8 }}>
          <Link to="/login" className="auth-footer-link" style={{ opacity: 0.6 }}>
            ← Back to Admin Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OrganizerLogin;
