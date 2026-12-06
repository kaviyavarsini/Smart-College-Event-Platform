import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiMail,
  FiLock,
  FiKey,
  FiArrowRight,
  FiArrowLeft,
  FiLoader,
  FiCheckCircle,
  FiShield,
  FiEye,
  FiEyeOff,
  FiRefreshCw,
} from 'react-icons/fi';
import authService from '../services/authService';
import Alert from '../components/Alert';
import '../styles/auth.css';

const OrganizerForgotPassword = () => {
  const navigate = useNavigate();

  // Current step: 1 = Enter Email, 2 = Verify OTP, 3 = Reset Password
  const [step, setStep] = useState(1);

  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const [serverSuccess, setServerSuccess] = useState('');

  // Step 1: Send OTP to email
  const handleSendOtp = async (e) => {
    e.preventDefault();
    setServerError('');
    setServerSuccess('');

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim()) {
      setErrors({ email: 'Email address is required' });
      return;
    } else if (!emailRegex.test(email.trim())) {
      setErrors({ email: 'Please enter a valid email address' });
      return;
    }

    setLoading(true);
    try {
      const res = await authService.organizerSendForgotPasswordOtp(email.trim());
      setServerSuccess(res.message || 'OTP has been sent to your email address.');
      setStep(2);
      setErrors({});
    } catch (err) {
      if (err.response?.status === 404 || err.response?.data?.message?.includes('not registered')) {
        setServerError('Email is not registered.');
      } else {
        setServerError(
          err.response?.data?.message || 'Failed to send OTP. Please verify your email.'
        );
      }
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setServerError('');
    setServerSuccess('');

    if (!otp.trim()) {
      setErrors({ otp: 'Please enter the 6-digit OTP' });
      return;
    } else if (otp.trim().length !== 6) {
      setErrors({ otp: 'OTP must be exactly 6 digits' });
      return;
    }

    setLoading(true);
    try {
      const res = await authService.organizerVerifyForgotPasswordOtp(email.trim(), otp.trim());
      setServerSuccess(res.message || 'OTP verified successfully.');
      setStep(3);
      setErrors({});
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Invalid or expired OTP. Please check and try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP helper
  const handleResendOtp = async () => {
    setServerError('');
    setServerSuccess('');
    setLoading(true);
    try {
      const res = await authService.organizerSendForgotPasswordOtp(email.trim());
      setServerSuccess(res.message || 'A new OTP has been sent to your email.');
    } catch (err) {
      setServerError(err.response?.data?.message || 'Failed to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setServerError('');
    setServerSuccess('');

    const newErrors = {};
    if (!newPassword) {
      newErrors.newPassword = 'New password is required';
    } else if (newPassword.length < 6) {
      newErrors.newPassword = 'Password must be at least 6 characters';
    }

    if (!confirmPassword) {
      newErrors.confirmPassword = 'Confirm password is required';
    } else if (newPassword !== confirmPassword) {
      newErrors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setLoading(true);
    try {
      const res = await authService.organizerResetPassword({
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
        confirmPassword,
      });

      // Redirect to login with success message
      navigate('/organizer/login', {
        state: {
          successMsg: res.message || 'Password reset successfully! Please login with your new password.',
        },
        replace: true,
      });
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Failed to reset password. Please try again.'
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
        {/* Step Indicator */}
        <div className="auth-step-progress">
          <div className={`step-node ${step >= 1 ? 'active' : ''} ${step > 1 ? 'completed' : ''}`}>
            <span>1</span>
            <small>Email</small>
          </div>
          <div className={`step-line ${step >= 2 ? 'active' : ''}`}></div>
          <div className={`step-node ${step >= 2 ? 'active' : ''} ${step > 2 ? 'completed' : ''}`}>
            <span>2</span>
            <small>OTP</small>
          </div>
          <div className={`step-line ${step >= 3 ? 'active' : ''}`}></div>
          <div className={`step-node ${step >= 3 ? 'active' : ''}`}>
            <span>3</span>
            <small>Reset</small>
          </div>
        </div>

        <div className="auth-brand">
          <div className="brand-badge">
            <FiShield />
            <span>Organizer Recovery</span>
          </div>
          <h1 className="auth-title">
            {step === 1 && 'Forgot Password'}
            {step === 2 && 'Verify OTP Code'}
            {step === 3 && 'Create New Password'}
          </h1>
          <p className="auth-subtitle">
            {step === 1 && 'Enter your registered email address to receive a secure OTP code'}
            {step === 2 && `Enter the 6-digit OTP code sent to ${email}`}
            {step === 3 && 'Set a strong new password for your organizer account'}
          </p>
        </div>

        {serverSuccess && <Alert type="success" message={serverSuccess} />}
        {serverError && <Alert type="error" message={serverError} />}

        {/* STEP 1: Enter Email Form */}
        {step === 1 && (
          <form onSubmit={handleSendOtp} className="auth-form" noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="forgot-email">
                Registered Email Address
              </label>
              <div className="input-wrapper">
                <FiMail className="input-icon" />
                <input
                  type="email"
                  id="org-forgot-email"
                  name="email"
                  className={`form-input ${errors.email ? 'input-error' : ''}`}
                  placeholder="Enter email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email) setErrors({});
                    if (serverError) setServerError('');
                  }}
                  disabled={loading}
                  autoFocus
                />
              </div>
              {errors.email && <span className="field-error-text">{errors.email}</span>}
            </div>

            <button
              type="submit"
              className="submit-btn"
              id="send-otp-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <FiLoader className="btn-spinner" />
                  <span>Sending OTP...</span>
                </>
              ) : (
                <>
                  <span>Send OTP Verification</span>
                  <FiArrowRight />
                </>
              )}
            </button>
          </form>
        )}

        {/* STEP 2: Enter & Verify OTP Form */}
        {step === 2 && (
          <form onSubmit={handleVerifyOtp} className="auth-form" noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="otp-input">
                6-Digit OTP Code
              </label>
              <div className="input-wrapper">
                <FiKey className="input-icon" />
                <input
                  type="text"
                  id="otp-input"
                  name="otp"
                  maxLength={6}
                  className={`form-input otp-code-input ${errors.otp ? 'input-error' : ''}`}
                  placeholder="Enter 6-digit OTP"
                  value={otp}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '');
                    setOtp(val);
                    if (errors.otp) setErrors({});
                    if (serverError) setServerError('');
                  }}
                  disabled={loading}
                  autoFocus
                />
              </div>
              {errors.otp && <span className="field-error-text">{errors.otp}</span>}
            </div>

            <div className="otp-resend-row">
              <span className="otp-resend-text">Didn't receive the OTP email?</span>
              <button
                type="button"
                onClick={handleResendOtp}
                className="otp-resend-btn"
                disabled={loading}
              >
                <FiRefreshCw />
                <span>Resend OTP</span>
              </button>
            </div>

            <button
              type="submit"
              className="submit-btn"
              id="verify-otp-btn"
              disabled={loading || otp.length !== 6}
            >
              {loading ? (
                <>
                  <FiLoader className="btn-spinner" />
                  <span>Verifying OTP...</span>
                </>
              ) : (
                <>
                  <span>Verify OTP</span>
                  <FiArrowRight />
                </>
              )}
            </button>

            <button
              type="button"
              className="back-step-btn"
              onClick={() => {
                setStep(1);
                setServerError('');
              }}
              disabled={loading}
            >
              <FiArrowLeft />
              <span>Change Email Address</span>
            </button>
          </form>
        )}

        {/* STEP 3: Reset Password Form */}
        {step === 3 && (
          <form onSubmit={handleResetPassword} className="auth-form" noValidate>
            <div className="form-group">
              <label className="form-label" htmlFor="new-password">
                New Password
              </label>
              <div className="input-wrapper">
                <FiLock className="input-icon" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="new-password"
                  name="newPassword"
                  className={`form-input has-toggle ${errors.newPassword ? 'input-error' : ''}`}
                  placeholder="Enter new password (min 6 characters)"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    if (errors.newPassword) setErrors((prev) => ({ ...prev, newPassword: '' }));
                  }}
                  disabled={loading}
                  autoFocus
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Hide' : 'Show'}
                  tabIndex="-1"
                >
                  {showPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              {errors.newPassword && (
                <span className="field-error-text">{errors.newPassword}</span>
              )}
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="confirm-new-password">
                Confirm New Password
              </label>
              <div className="input-wrapper">
                <FiLock className="input-icon" />
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  id="confirm-new-password"
                  name="confirmPassword"
                  className={`form-input has-toggle ${errors.confirmPassword ? 'input-error' : ''}`}
                  placeholder="Confirm your new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirmPassword)
                      setErrors((prev) => ({ ...prev, confirmPassword: '' }));
                  }}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="password-toggle-btn"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  aria-label={showConfirmPassword ? 'Hide' : 'Show'}
                  tabIndex="-1"
                >
                  {showConfirmPassword ? <FiEyeOff /> : <FiEye />}
                </button>
              </div>
              {errors.confirmPassword && (
                <span className="field-error-text">{errors.confirmPassword}</span>
              )}
            </div>

            <button
              type="submit"
              className="submit-btn"
              id="reset-password-btn"
              disabled={loading}
            >
              {loading ? (
                <>
                  <FiLoader className="btn-spinner" />
                  <span>Updating Password...</span>
                </>
              ) : (
                <>
                  <FiCheckCircle />
                  <span>Reset & Update Password</span>
                </>
              )}
            </button>
          </form>
        )}

        <div className="auth-footer">
          Remember your password?
          <Link to="/organizer/login" className="auth-footer-link" id="back-to-login-link">
            Back to Organizer Login
          </Link>
        </div>
      </div>
    </div>
  );
};

export default OrganizerForgotPassword;
