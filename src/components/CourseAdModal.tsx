import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Megaphone,
  X,
} from 'lucide-react';
import { LESSONS_PER_AD_TRIGGER, SafeActiveAd } from '../utils/lessonAds';

interface CourseAdModalProps {
  isOpen: boolean;
  ads: SafeActiveAd[];
  courseTitle?: string;
  isPreview?: boolean;
  onClose: () => void;
}

export const CourseAdModal: React.FC<CourseAdModalProps> = ({
  isOpen,
  ads,
  courseTitle,
  isPreview = false,
  onClose,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setCurrentIndex(0);
    }
  }, [isOpen, ads.length]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || ads.length === 0) return null;

  const safeIndex = Math.min(currentIndex, ads.length - 1);
  const currentAd = ads[safeIndex];
  const isFirst = safeIndex === 0;
  const isLast = safeIndex === ads.length - 1;

  const handleNext = () => {
    if (isLast) {
      onClose();
      return;
    }
    setCurrentIndex((prev) => Math.min(prev + 1, ads.length - 1));
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => Math.max(prev - 1, 0));
  };

  return (
    <div
      className="modal-backdrop course-ad-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Sponsored ad ${safeIndex + 1} of ${ads.length}`}
    >
      <div className="glass-card modal-panel course-ad-modal-panel">
        <div className="course-ad-modal-header">
          <div className="course-ad-modal-badges">
            <span className="glass-pill course-ad-pill">
              <Megaphone size={13} />
              <span>
                Ad {safeIndex + 1} of {ads.length}
              </span>
            </span>
            <span className="course-ad-context">
              {isPreview
                ? 'Owner preview'
                : `${LESSONS_PER_AD_TRIGGER} lessons completed${courseTitle ? ` • ${courseTitle}` : ''}`}
            </span>
          </div>
          <button
            type="button"
            className="btn-glass"
            onClick={onClose}
            aria-label="Close ad"
            style={{ padding: 8 }}
          >
            <X size={18} />
          </button>
        </div>

        <a
          className="course-ad-media-link"
          href={currentAd.href}
          target={currentAd.opensNewTab ? '_blank' : undefined}
          rel={currentAd.opensNewTab ? 'noopener noreferrer' : undefined}
          aria-label={currentAd.title ? `Open ${currentAd.title}` : 'Open advertisement'}
        >
          <img
            src={currentAd.imageData}
            alt={currentAd.title || `Sponsored advertisement ${safeIndex + 1}`}
          />
        </a>

        {currentAd.title && (
          <h3 className="font-display course-ad-title">{currentAd.title}</h3>
        )}

        {ads.length > 1 && (
          <div className="course-ad-dots" aria-hidden="true">
            {ads.map((ad, index) => (
              <span
                key={ad.id}
                className={`course-ad-dot${index === safeIndex ? ' is-active' : ''}`}
              />
            ))}
          </div>
        )}

        <div className="course-ad-modal-actions">
          {ads.length > 1 && (
            <button
              type="button"
              className="btn-glass"
              onClick={handlePrev}
              disabled={isFirst}
            >
              <ArrowLeft size={16} />
              <span>Previous</span>
            </button>
          )}

          <a
            className="btn-glass"
            href={currentAd.href}
            target={currentAd.opensNewTab ? '_blank' : undefined}
            rel={currentAd.opensNewTab ? 'noopener noreferrer' : undefined}
          >
            <ExternalLink size={16} />
            <span>Visit Link</span>
          </a>

          <button
            type="button"
            className="btn-primary"
            onClick={handleNext}
          >
            {isLast ? (
              <>
                <Check size={16} />
                <span>{isPreview ? 'Finish Preview' : 'Continue Learning'}</span>
              </>
            ) : (
              <>
                <span>Next Ad ({safeIndex + 1}/{ads.length})</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
