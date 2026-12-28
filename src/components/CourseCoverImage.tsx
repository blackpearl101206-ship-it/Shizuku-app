import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { getSafeCourseImageSource } from '../utils/courseVideo';

interface CourseCoverImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackClassName?: string;
}

export const CourseCoverImage: React.FC<CourseCoverImageProps> = ({
  src,
  alt,
  className,
  fallbackClassName,
}) => {
  const safeSrc = src ? getSafeCourseImageSource(src) : null;
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [safeSrc]);

  if (!safeSrc || failedSrc === safeSrc) {
    return (
      <div className={fallbackClassName ?? className} aria-hidden="true">
        <Sparkles size={24} />
      </div>
    );
  }

  return (
    <img
      className={className}
      src={safeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      onError={() => setFailedSrc(safeSrc)}
    />
  );
};
