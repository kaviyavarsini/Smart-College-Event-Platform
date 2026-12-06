import React, { useEffect } from 'react';
import { FiCheckCircle, FiAlertCircle, FiInfo, FiAlertTriangle, FiX } from 'react-icons/fi';

/**
 * ActionPopup Modal
 * Shows a centered modal popup box for success, error, info, or confirmation dialogs.
 * Supports confirmation mode (Confirm vs Cancel) or informational dismiss (OK).
 */
const ActionPopup = ({
  isOpen,
  type = 'success', // 'success' | 'error' | 'info' | 'warning'
  title,
  message,
  onClose,
  onConfirm,
  showCancel = false,
  confirmText = 'OK',
  cancelText = 'Cancel',
  autoCloseMs = 0,
}) => {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    let timer;
    if (autoCloseMs > 0 && onClose && !showCancel && !onConfirm) {
      timer = setTimeout(() => {
        onClose();
      }, autoCloseMs);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (timer) clearTimeout(timer);
    };
  }, [isOpen, autoCloseMs, onClose, showCancel, onConfirm]);

  if (!isOpen || !message) return null;

  const isSuccess = type === 'success';
  const isWarning = type === 'warning';
  const defaultTitle = isSuccess
    ? 'Action Successful'
    : type === 'error'
    ? 'Action Failed'
    : isWarning
    ? 'Confirmation Required'
    : 'Notification';

  const hasConfirmAction = Boolean(showCancel || onConfirm);

  const handleConfirmClick = () => {
    if (onConfirm) {
      onConfirm();
    } else if (onClose) {
      onClose();
    }
  };

  return (
    <div className="action-popup-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className={`action-popup-card popup-${type}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="action-popup-close-btn"
          onClick={onClose}
          aria-label="Close popup"
        >
          <FiX size={18} />
        </button>

        <div className={`action-popup-icon-wrap icon-wrap-${type}`}>
          {isSuccess ? (
            <FiCheckCircle size={36} />
          ) : type === 'error' ? (
            <FiAlertCircle size={36} />
          ) : isWarning ? (
            <FiAlertTriangle size={36} />
          ) : (
            <FiInfo size={36} />
          )}
        </div>

        <div className="action-popup-body">
          <h3 className="action-popup-title">{title || defaultTitle}</h3>
          <p className="action-popup-message">{message}</p>
        </div>

        <div className="action-popup-footer">
          {hasConfirmAction && (
            <button
              type="button"
              className="action-popup-btn action-popup-cancel-btn"
              onClick={onClose}
            >
              {cancelText}
            </button>
          )}
          <button
            type="button"
            className={`action-popup-btn btn-${type}`}
            onClick={handleConfirmClick}
            autoFocus
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ActionPopup;
