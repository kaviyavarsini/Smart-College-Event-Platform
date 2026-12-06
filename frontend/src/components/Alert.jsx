import React from 'react';
import { FiAlertCircle, FiCheckCircle } from 'react-icons/fi';

const Alert = ({ type = 'error', message, title }) => {
  if (!message) return null;

  return (
    <div className={`auth-alert ${type}`} role="alert">
      <div className="auth-alert-icon">
        {type === 'success' ? <FiCheckCircle /> : <FiAlertCircle />}
      </div>
      <div className="auth-alert-content">
        {title && <div className="auth-alert-title">{title}</div>}
        <div className="auth-alert-msg">{message}</div>
      </div>
    </div>
  );
};

export default Alert;
