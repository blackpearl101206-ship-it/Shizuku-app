import React, { useMemo, useState } from 'react';
import { OwnerAd } from '../types/app';
import { getSafeAdHref } from '../utils/adLinks';

interface AdBannerProps {
  ads: OwnerAd[];
}

interface SafeAdItem {
  id: string;
  imageData: string;
  href: string;
  opensNewTab: boolean;
}

export const AdBanner: React.FC<AdBannerProps> = ({ ads }) => {
  const [isPaused, setIsPaused] = useState(false);

  const safeAds = useMemo<SafeAdItem[]>(() => {
    const items: SafeAdItem[] = [];
    for (const ad of ads) {
      if (!ad.active || !ad.imageData.startsWith('data:image/')) continue;
      const href = getSafeAdHref(ad.targetLink);
      if (!href) continue;
      let opensNewTab = false;
      try {
        opensNewTab =
          new URL(href, window.location.origin).origin !== window.location.origin;
      } catch {
        opensNewTab = false;
      }
      items.push({ id: ad.id, imageData: ad.imageData, href, opensNewTab });
    }
    return items;
  }, [ads]);

  if (safeAds.length === 0) return null;

  // Duplicate the list so translating -50% creates a seamless infinite marquee loop.
  const loopSeed = safeAds.length === 1 ? [...safeAds, ...safeAds, ...safeAds] : safeAds;
  const marqueeItems = [...loopSeed, ...loopSeed];
  const durationSeconds = Math.max(14, loopSeed.length * 6);

  return (
    <div className="ad-banner-frame" aria-label="Sponsored advertisements">
      <div
        className={`ad-banner-strip${isPaused ? ' is-paused' : ''}`}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onPointerDown={() => setIsPaused(true)}
        onPointerUp={() => setIsPaused(false)}
        onPointerCancel={() => setIsPaused(false)}
        onTouchStart={() => setIsPaused(true)}
        onTouchEnd={() => setIsPaused(false)}
        onFocus={() => setIsPaused(true)}
        onBlur={() => setIsPaused(false)}
      >
        <div
          className="ad-banner-track"
          style={
            {
              '--ad-marquee-duration': `${durationSeconds}s`,
            } as React.CSSProperties
          }
        >
          {marqueeItems.map((ad, index) => (
            <a
              key={`${ad.id}-${index}`}
              className="ad-banner-item"
              href={ad.href}
              target={ad.opensNewTab ? '_blank' : undefined}
              rel={ad.opensNewTab ? 'noopener noreferrer' : undefined}
              aria-label="Open advertisement"
              tabIndex={index >= loopSeed.length ? -1 : undefined}
              aria-hidden={index >= loopSeed.length ? true : undefined}
            >
              <img src={ad.imageData} alt={index >= loopSeed.length ? '' : 'Advertisement'} />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
};
