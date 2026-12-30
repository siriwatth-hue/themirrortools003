import React, { useEffect, useState } from 'react';
import { Wrench } from 'lucide-react';
import { isValidLogoUrl } from '../utils/branding';

interface BrandLogoProps {
  logoUrl?: string;
  appName: string;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  logoUrl,
  appName,
  size = 'md',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  const trimmed = (logoUrl || '').trim();
  const showImage = Boolean(trimmed && isValidLogoUrl(trimmed) && !imgError);

  if (size === 'sm') {
    return showImage ? (
      <img
        src={logoUrl}
        alt={`โลโก้ ${appName}`}
        onError={() => setImgError(true)}
        className="w-5 h-5 rounded object-contain shrink-0"
      />
    ) : (
      <Wrench className="w-4 h-4 text-amber-600 shrink-0" />
    );
  }

  const wrapperClass =
    size === 'lg'
      ? 'w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-400 p-0.5 shadow-md shadow-orange-500/20 flex items-center justify-center shrink-0'
      : 'w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500 via-orange-500 to-amber-400 p-0.5 shadow-md shadow-orange-500/20 flex items-center justify-center shrink-0';

  const innerClass =
    size === 'lg'
      ? 'w-full h-full bg-white rounded-[14px] flex items-center justify-center overflow-hidden p-1'
      : 'w-full h-full bg-white rounded-[10px] flex items-center justify-center overflow-hidden p-0.5';

  const iconClass =
    size === 'lg'
      ? 'w-8 h-8 text-amber-600 transform -rotate-12'
      : 'w-5 h-5 text-amber-600 transform -rotate-12';

  return (
    <div className={wrapperClass}>
      <div className={innerClass}>
        {showImage ? (
          <img
            src={logoUrl}
            alt={`โลโก้ ${appName}`}
            onError={() => setImgError(true)}
            className="w-full h-full object-contain rounded-lg"
          />
        ) : (
          <Wrench className={iconClass} />
        )}
      </div>
    </div>
  );
};
