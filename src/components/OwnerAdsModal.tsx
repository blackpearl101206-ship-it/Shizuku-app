import React, { useEffect, useState } from 'react';
import { ImagePlus, Megaphone, Trash2, X } from 'lucide-react';
import { OwnerAd } from '../types/app';
import { getSafeAdHref } from '../utils/adLinks';

interface OwnerAdsModalProps {
  isOpen: boolean;
  ownerMode: boolean;
  ads: OwnerAd[];
  onClose: () => void;
  onAddAd: (ad: OwnerAd) => boolean;
  onToggleAd: (adId: string) => boolean;
  onDeleteAd: (adId: string) => boolean;
}

const MAX_IMAGE_SIZE = 1.5 * 1024 * 1024;

export const OwnerAdsModal: React.FC<OwnerAdsModalProps> = ({
  isOpen,
  ownerMode,
  ads,
  onClose,
  onAddAd,
  onToggleAd,
  onDeleteAd,
}) => {
  const [imageData, setImageData] = useState('');
  const [targetLink, setTargetLink] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setImageData('');
      setTargetLink('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen || !ownerMode) return null;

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

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!ownerMode) return;
    if (!imageData) {
      setError('Upload an image before publishing the ad.');
      return;
    }

    const safeHref = getSafeAdHref(targetLink);
    if (!safeHref) {
      setError('Enter a valid http://, https://, or internal path link.');
      return;
    }

    const saved = onAddAd({
      id: `ad-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      imageData,
      targetLink: safeHref,
      active: true,
      createdAt: new Date().toISOString(),
    });
    if (!saved) {
      setError('Could not save this ad. Free browser storage and try again.');
      return;
    }
    setImageData('');
    setTargetLink('');
    setError('');
  };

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
              <p>Active ads rotate in the banner at the top of every page.</p>
            </div>
          </div>
          <button type="button" className="btn-glass" onClick={onClose} aria-label="Close ad manager" style={{ padding: 8 }}>
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field-group">
            <label className="field-label" htmlFor="owner-ad-image">Banner image *</label>
            <input
              id="owner-ad-image"
              type="file"
              accept="image/*"
              className="glass-input no-icon ad-file-input"
              onChange={handleImageChange}
            />
            <span className="ad-form-hint">Image files up to 1.5 MB are saved in this browser.</span>
          </div>

          {imageData && (
            <div className="ad-preview">
              <img src={imageData} alt="Preview of the new banner ad" />
            </div>
          )}

          <div className="field-group">
            <label className="field-label" htmlFor="owner-ad-link">Target link *</label>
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
              }}
            />
          </div>

          {error && <p className="ad-form-error" role="alert">{error}</p>}

          <div className="owner-ads-submit">
            <button type="submit" className="btn-primary">
              <ImagePlus size={17} />
              <span>Publish Ad</span>
            </button>
          </div>
        </form>

        <section className="owner-ad-list" aria-label="Existing ads">
          <h3>Existing ads ({ads.length})</h3>
          {ads.length === 0 ? (
            <p className="ad-form-hint">No ads have been added yet.</p>
          ) : (
            ads.map((ad) => (
              <div className="owner-ad-row" key={ad.id}>
                <img src={ad.imageData} alt="" />
                <span className="owner-ad-url" title={ad.targetLink}>{ad.targetLink}</span>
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
            ))
          )}
        </section>
      </div>
    </div>
  );
};
