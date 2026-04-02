import React from 'react';

type LogoProps = {
  className?: string;
  showText?: boolean;
  variant?: 'full' | 'mark';
};

export const Logo: React.FC<LogoProps> = ({ className = '', showText = true, variant = 'mark' }) => {
  // If the full banner is requested, prefer the provided image in `public/`.
  if (variant === 'full') {
    return (
      <div className={`flex items-center justify-center ${className}`}>
        <img src="/sortyx-logo.png" alt="Sortyx" className="object-contain max-w-full h-auto" />
      </div>
    );
  }

  // Default small mark (SVG) with optional text used in sidebars and compact places.
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      <div className="relative w-12 h-12 flex-shrink-0">
        <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-xl">
          <circle cx="50" cy="50" r="49" fill="white" />
          <mask id="circleMask">
            <circle cx="50" cy="50" r="47" fill="white" />
          </mask>
          <g mask="url(#circleMask)">
            <rect x="0" y="0" width="50" height="100" fill="#0f0a19" />
            <g stroke="white" strokeWidth="1.2" fill="none" opacity="0.9">
              <path d="M15 30 L35 30 L40 25" />
              <path d="M20 45 L40 45 L45 50" />
              <path d="M18 65 L30 65 L40 75" />
              <path d="M25 85 L45 85" />
              <circle cx="15" cy="30" r="1.5" fill="white" />
              <circle cx="20" cy="45" r="1.5" fill="white" />
              <circle cx="18" cy="65" r="1.5" fill="white" />
              <circle cx="25" cy="85" r="1.5" fill="white" />
            </g>
            <rect x="50" y="0" width="50" height="100" fill="#6d44b8" />
            <path d="M50 0 L100 0 L100 100 L50 100 Z" fill="url(#grad1)" />
            <defs>
              <linearGradient id="grad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" style={{ stopColor: '#7c52a5', stopOpacity: 1 }} />
                <stop offset="100%" style={{ stopColor: '#4a72b2', stopOpacity: 1 }} />
              </linearGradient>
            </defs>
            <path d="M50 20 L100 70 L100 100 L80 100 Z" fill="white" opacity="0.1" />
          </g>
          <circle cx="50" cy="50" r="22" fill="white" />
          <path
            d="M38 50 C38 44 42 40 46 40 C50 40 50 50 54 50 C58 50 62 44 62 50 C62 56 58 60 54 60 C50 60 50 50 46 50 C42 50 38 56 38 50 Z"
            fill="none"
            stroke="#6d44b8"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path d="M57 57 L62 60 L58 65" fill="none" stroke="#6d44b8" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {showText && (
        <div className="flex flex-col leading-none">
          <span className="text-3xl font-black tracking-tighter italic bg-gradient-to-r from-[#4a72b2] to-[#7c52a5] bg-clip-text text-transparent drop-shadow-sm">
            SORTYX
          </span>
          <div className="flex items-center gap-1.5 self-end -mt-1">
            <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#2a9eb0]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="2" fill="currentColor" />
              <path d="M16.24 7.76a6 6 0 0 1 0 8.48" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              <path d="M12 2v2" />
              <path d="M12 20v2" />
            </svg>
            <span className="text-[11px] font-black text-[#2a9eb0] tracking-[0.2em]">IOT</span>
          </div>
        </div>
      )}
    </div>
  );
};
