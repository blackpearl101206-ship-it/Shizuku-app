import React, { useEffect, useState } from 'react';
import { OwnerAd } from '../types/app';
import { getSafeAdHref } from '../utils/adLinks';

interface AdBannerProps {
  ads: OwnerAd[];
}

export const AdBanner: React.FC<AdBannerProps> = ({ ads }) => {
  const activeAds = ads.filter(
    (ad) => ad.active && ad.imageData.startsWith('data:image/')
  );
  const [currentAdIndex, setCurrentAdIndex] = useState(0);

  useEffect(() => {
    if (activeAds.length < 2) return;
    const timer = window.setInterval(() => {
      setCurrentAdIndex((index) => (index + 1) % activeAds.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [activeAds.length]);

  const ad = activeAds[currentAdIndex % (activeAds.length || 1)];
  if (!ad) return null;

  const href = getSafeAdHref(ad.targetLink);
  if (!href) return null;

  const opensNewTab = new URL(href, window.location.origin).origin !== window.location.origin;

  return (
    <div className="ad-banner-frame" aria-label="Sponsored advertisement">
      <a
        key={ad.id}
        className="ad-banner-link"
        href={href}
        target={opensNewTab ? '_blank' : undefined}
        rel={opensNewTab ? 'noopener noreferrer' : undefined}
        aria-label="Open advertisement"
      >
        <img src={ad.imageData} alt="Advertisement" />
      </a>
    </div>
  );
};
