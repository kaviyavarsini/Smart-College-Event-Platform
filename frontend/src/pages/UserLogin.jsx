import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  FiMail, FiLock, FiEye, FiEyeOff, FiArrowRight, FiLoader,
} from 'react-icons/fi';
import userService from '../services/userService';
import authService from '../services/authService';
import Alert from '../components/Alert';
import '../styles/auth.css';

const UserLogin = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [formData, setFormData] = useState({ email: '', password: '' });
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
      if (role === 'ROLE_USER') navigate('/user/dashboard', { replace: true });
      else if (role === 'ROLE_ORGANIZER') navigate('/organizer/dashboard', { replace: true });
      else navigate('/admin/dashboard', { replace: true });
    }
  }, [navigate]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
    if (serverError) setServerError('');
  };

  const validate = () => {
    const newErrors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) newErrors.email = 'Email is required';
    else if (!emailRegex.test(formData.email.trim())) newErrors.email = 'Enter a valid email';
    if (!formData.password) newErrors.password = 'Password is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setLoading(true);
    try {
      await userService.login({
        email: formData.email.trim(),
        password: formData.password,
      });
      const destination = location.state?.from?.pathname || '/user/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      setServerError(err.response?.data?.message || 'Invalid email or password.');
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
            <span className="brand-badge-dot" style={{ background: '#3b82f6' }}></span>
            STUDENT PORTAL
          </div>
          <h1 className="auth-title">Student Login</h1>
          <p className="auth-subtitle">Sign in to view and register for events</p>
        </div>

        {successMessage && <Alert type="success" message={successMessage} />}
        {serverError && <Alert type="error" message={serverError} />}

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          <div className="form-group">
            <label className="form-label" htmlFor="user-login-email">Email Address</label>
            <div className="input-wrapper">
              <FiMail className="input-icon" />
              <input
                type="email"
                id="user-login-email"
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
              <label className="form-label" htmlFor="user-login-password">Password</label>
              <Link to="/user/forgot-password" className="forgot-password-link" id="user-forgot-password-link">
                Forgot Password?
              </Link>
            </div>
            <div className="input-wrapper">
              <FiLock className="input-icon" />
              <input
                type={showPassword ? 'text' : 'password'}
                id="user-login-password"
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

          <button type="submit" className="submit-btn" id="user-login-submit-btn" disabled={loading}>
            {loading ? (
              <><FiLoader className="btn-spinner" /><span>Signing in...</span></>
            ) : (
              <><span>Sign In</span><FiArrowRight /></>
            )}
          </button>
        </form>

        <div className="auth-footer">
          New student?{' '}
          <Link to="/user/register" className="auth-footer-link" id="go-to-user-register">
            Register Here
          </Link>
        </div>
      </div>
    </div>
  );
};

export default UserLogin;
