import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  ImagePlus,
  Megaphone,
  Pencil,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { OwnerAd } from '../types/app';
import { getSafeAdHref } from '../utils/adLinks';
import { LESSONS_PER_AD_TRIGGER } from '../utils/lessonAds';

export interface OwnerAdsManagerProps {
  ownerMode: boolean;
  ads: OwnerAd[];
  onAddAd: (ad: OwnerAd) => boolean;
  onUpdateAd: (ad: OwnerAd) => boolean;
  onToggleAd: (adId: string) => boolean;
  onMoveAd: (adId: string, direction: 'up' | 'down') => boolean;
  onDeleteAd: (adId: string) => boolean;
  onPreviewAds?: () => void;
  resetToken?: number;
}

interface OwnerAdsModalProps extends Omit<OwnerAdsManagerProps, 'resetToken'> {
  isOpen: boolean;
  onClose: () => void;
}

const MAX_IMAGE_SIZE = 1.5 * 1024 * 1024;

export const OwnerAdsManager: React.FC<OwnerAdsManagerProps> = ({
  ownerMode,
  ads,
  onAddAd,
  onUpdateAd,
  onToggleAd,
  onMoveAd,
  onDeleteAd,
  onPreviewAds,
  resetToken,
}) => {
  const [editingAdId, setEditingAdId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [imageData, setImageData] = useState('');
  const [targetLink, setTargetLink] = useState('');
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const resetForm = () => {
    setEditingAdId(null);
    setTitle('');
    setImageData('');
    setTargetLink('');
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    resetForm();
    setStatusMessage('');
  }, [resetToken]);

  // If the ad currently being edited is deleted, exit edit mode cleanly.
  useEffect(() => {
    if (editingAdId && !ads.some((ad) => ad.id === editingAdId)) {
      resetForm();
    }
  }, [ads, editingAdId]);

  if (!ownerMode) return null;

  const activeCount = ads.filter((ad) => ad.active).length;

  const handleImageChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Choose a valid image file.');
      event.target.value = '';
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      setError('Choose an image smaller than 1.5 MB.');
      event.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string' || !reader.result.startsWith('data:image/')) {
        setError('The selected file could not be read as an image.');
        return;
      }
      setImageData(reader.result);
      setError('');
    };
    reader.onerror = () => setError('The selected image could not be read.');
    reader.readAsDataURL(file);
  };

  const handleStartEdit = (ad: OwnerAd) => {
    setEditingAdId(ad.id);
    setTitle(ad.title ?? '');
    setImageData(ad.imageData);
    setTargetLink(ad.targetLink);
    setError('');
    setStatusMessage('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ownerMode) return;
    if (!imageData) {
      setError('Upload an image before saving the ad.');
      return;
    }

    const safeHref = getSafeAdHref(targetLink);
    if (!safeHref) {
      setError('Enter a valid http://, https://, or internal path link.');
      return;
    }

    const cleanTitle = title.trim();

    if (editingAdId) {
      const existing = ads.find((ad) => ad.id === editingAdId);
      if (!existing) {
        resetForm();
        return;
      }
      const saved = onUpdateAd({
        ...existing,
        ...(cleanTitle ? { title: cleanTitle } : { title: undefined }),
        imageData,
        targetLink: safeHref,
      });
      if (!saved) {
        setError('Could not save changes. Free browser storage and try again.');
        return;
      }
      resetForm();
      setStatusMessage('Ad updated.');
      return;
    }

    const saved = onAddAd({
      id: `ad-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      ...(cleanTitle ? { title: cleanTitle } : {}),
      imageData,
      targetLink: safeHref,
      active: true,
      createdAt: new Date().toISOString(),
    });
    if (!saved) {
      setError('Could not save this ad. Free browser storage and try again.');
      return;
    }
    resetForm();
    setStatusMessage('Ad published.');
  };

  return (
    <div className="owner-ads-manager">
      <div className="owner-ads-summary-bar">
        <p className="ad-form-hint" style={{ margin: 0 }}>
          {activeCount} active / {ads.length} total • Active ads appear one by one after a learner completes {LESSONS_PER_AD_TRIGGER} lessons in a course.
        </p>
        {onPreviewAds && activeCount > 0 && (
          <button
            type="button"
            className="btn-glass owner-ad-preview-btn"
            onClick={onPreviewAds}
          >
            <Eye size={15} />
            <span>Preview Ads</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="owner-ads-form">
        <div className="owner-ads-form-header">
          <h4>{editingAdId ? 'Edit Ad' : 'Add New Ad'}</h4>
          {editingAdId && (
            <button
              type="button"
              className="btn-glass owner-ad-toggle"
              onClick={resetForm}
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="owner-ad-title">
            Ad title (optional)
          </label>
          <input
            id="owner-ad-title"
            type="text"
            className="glass-input no-icon"
            placeholder="e.g., Special Course Promo"
            value={title}
            maxLength={100}
            onChange={(event) => {
              setTitle(event.target.value);
              setError('');
              setStatusMessage('');
            }}
          />
        </div>

        <div className="field-group">
          <label className="field-label" htmlFor="owner-ad-image">
            Ad image {editingAdId ? '(upload to replace)' : '*'}
          </label>
          <input
            ref={fileInputRef}
            id="owner-ad-image"
            type="file"
            accept="image/*"
            className="glass-input no-icon ad-file-input"
            onChange={handleImageChange}
          />
          <span className="ad-form-hint">
            Image files up to 1.5 MB are saved and synced to learners.
          </span>
        </div>

        {imageData && (
          <div className="ad-preview">
            <img src={imageData} alt="Preview of the ad" />
          </div>
        )}

        <div className="field-group">
          <label className="field-label" htmlFor="owner-ad-link">
            Target link *
          </label>
          <input
            id="owner-ad-link"
            type="text"
            inputMode="url"
            autoComplete="url"
            className="glass-input no-icon"
            placeholder="https://example.com or /courses"
            value={targetLink}
            onChange={(event) => {
              setTargetLink(event.target.value);
              setError('');
              setStatusMessage('');
            }}
          />
        </div>

        {error && <p className="ad-form-error" role="alert">{error}</p>}
        {statusMessage && !error && (
          <p className="ad-form-success" role="status">{statusMessage}</p>
        )}

        <div className="owner-ads-submit">
          <button type="submit" className="btn-primary">
            {editingAdId ? <Save size={17} /> : <ImagePlus size={17} />}
            <span>{editingAdId ? 'Save Ad Changes' : 'Publish Ad'}</span>
          </button>
        </div>
      </form>

      <section className="owner-ad-list" aria-label="Existing ads">
        <h3>Existing ads ({ads.length})</h3>
        {ads.length === 0 ? (
          <p className="ad-form-hint">No ads have been added yet.</p>
        ) : (
          ads.map((ad, index) => {
            const isEditing = editingAdId === ad.id;
            return (
              <div
                className={`owner-ad-row${isEditing ? ' is-editing' : ''}`}
                key={ad.id}
              >
                <span className="owner-ad-order" title={`Order #${index + 1}`}>
                  {index + 1}
                </span>
                <img src={ad.imageData} alt={ad.title || 'Ad preview'} />
                <div className="owner-ad-meta">
                  {ad.title && (
                    <strong className="owner-ad-name" title={ad.title}>
                      {ad.title}
                    </strong>
                  )}
                  <span className="owner-ad-url" title={ad.targetLink}>
                    {ad.targetLink}
                  </span>
                </div>
                <div className="owner-ad-actions">
                  <button
                    type="button"
                    className="btn-glass owner-ad-icon-btn"
                    disabled={index === 0}
                    onClick={() => {
                      if (!onMoveAd(ad.id, 'up')) {
                        setError('Could not reorder this ad.');
                      }
                    }}
                    aria-label="Move ad up"
                    title="Show earlier"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-glass owner-ad-icon-btn"
                    disabled={index === ads.length - 1}
                    onClick={() => {
                      if (!onMoveAd(ad.id, 'down')) {
                        setError('Could not reorder this ad.');
                      }
                    }}
                    aria-label="Move ad down"
                    title="Show later"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn-glass owner-ad-toggle"
                    onClick={() => handleStartEdit(ad)}
                    aria-label={`Edit ${ad.title || 'ad'}`}
                  >
                    <Pencil size={14} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    className="btn-glass owner-ad-toggle"
                    onClick={() => {
                      if (!onToggleAd(ad.id)) {
                        setError('Could not save this change. Free browser storage and try again.');
                      }
                    }}
                    aria-pressed={ad.active}
                  >
                    {ad.active ? 'Active' : 'Inactive'}
                  </button>
                  <button
                    type="button"
                    className="btn-glass owner-ad-delete"
                    onClick={() => {
                      if (!window.confirm('Delete this ad?')) return;
                      if (!onDeleteAd(ad.id)) {
                        setError('Could not delete this ad. Free browser storage and try again.');
                      }
                    }}
                    aria-label="Delete ad"
                    title="Delete ad"
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>
    </div>
  );
};

export const OwnerAdsModal: React.FC<OwnerAdsModalProps> = ({
  isOpen,
  ownerMode,
  ads,
  onClose,
  onAddAd,
  onUpdateAd,
  onToggleAd,
  onMoveAd,
  onDeleteAd,
  onPreviewAds,
}) => {
  if (!isOpen || !ownerMode) return null;

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Owner ad management">
      <div className="glass-card modal-panel owner-ads-panel">
        <div className="owner-ads-heading">
          <div className="owner-ads-title">
            <div className="brand-cube" style={{ width: 40, height: 40 }}>
              <Megaphone size={19} />
            </div>
            <div>
              <h2>Owner Studio — Manage Ads</h2>
              <p>
                Add, edit, reorder, and activate ads shown after {LESSONS_PER_AD_TRIGGER} watched lessons.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="btn-glass"
            onClick={onClose}
            aria-label="Close ad manager"
            style={{ padding: 8 }}
          >
            <X size={18} />
          </button>
        </div>

        <OwnerAdsManager
          ownerMode={ownerMode}
          ads={ads}
          onAddAd={onAddAd}
          onUpdateAd={onUpdateAd}
          onToggleAd={onToggleAd}
          onMoveAd={onMoveAd}
          onDeleteAd={onDeleteAd}
          onPreviewAds={onPreviewAds}
          resetToken={isOpen ? 1 : 0}
        />
      </div>
    </div>
  );
};
