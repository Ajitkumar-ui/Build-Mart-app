import { useState } from 'react';
import { Layers, ShieldCheck, Wrench, Zap } from 'lucide-react';

interface MaterialImageProps {
  src: string;
  alt: string;
  category?: string;
  className?: string;
}

export function MaterialImage({ src, alt, category = '', className = '' }: MaterialImageProps) {
  const [failed, setFailed] = useState(false);

  const isSvgIllustration = src.startsWith('svg:') || failed || !src;

  if (!isSvgIllustration) {
    return (
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover ${className}`}
      />
    );
  }

  const kind = src.replace('svg:', '') || category.toLowerCase();

  return (
    <div
      role="img"
      aria-label={alt}
      className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-slate-100 via-slate-50 to-slate-200 text-slate-700 ${className}`}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full opacity-35"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="bp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
            <path
              d="M 24 0 L 0 0 0 24"
              fill="none"
              stroke="#94A3B8"
              strokeWidth="0.6"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#bp-grid)" />
      </svg>

      <div className="relative z-10 flex flex-col items-center gap-2 px-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-900 text-orange-400 shadow-sm">
          {kind.includes('electr') ? (
            <Zap className="h-6 w-6" />
          ) : kind.includes('roof') ? (
            <Layers className="h-6 w-6" />
          ) : kind.includes('tool') ? (
            <Wrench className="h-6 w-6" />
          ) : (
            <ShieldCheck className="h-6 w-6" />
          )}
        </div>
        <span className="font-display text-xs font-semibold tracking-wide text-slate-600">
          {category || 'Standard Specification'}
        </span>
      </div>
    </div>
  );
}
