import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { TELEGRAM_SUPPORT_URL } from '../utils/constants';

interface PremiumModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const PremiumModal: React.FC<PremiumModalProps> = ({ isOpen, onClose }) => {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="premium-modal-heading"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="glass-card modal-panel premium-modal-panel">
        <div className="premium-modal-header">
          <button
            type="button"
            className="btn-glass premium-modal-close"
            onClick={onClose}
            aria-label="Close premium modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="premium-modal-copy">
          <p id="premium-modal-heading" className="premium-modal-title">
            Please get premium First
          </p>
          <p className="premium-modal-sub">To get premium</p>
          <p className="premium-modal-price">
            You need to paid 3000 MMK
            <br />
            For One month
          </p>
          <p className="premium-modal-cta">Please click the Telegram logo</p>
        </div>

        <a
          className="premium-telegram-btn"
          href={TELEGRAM_SUPPORT_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Open Telegram to get premium"
          title="Open Telegram to get premium"
        >
          <svg viewBox="0 0 24 24" focusable="false" aria-hidden="true">
            <path d="M21.6 4.2 18.4 19c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L5.8 12.6.9 11c-1.1-.3-1.1-1.1.2-1.6l19-7.3c.9-.3 1.7.2 1.5 2.1Z" />
          </svg>
        </a>
      </div>
    </div>
  );
};
