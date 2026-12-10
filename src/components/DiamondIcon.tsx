import React from 'react';

interface DiamondIconProps {
  className?: string;
  glow?: boolean;
}

export const DiamondIcon: React.FC<DiamondIconProps> = ({
  className = 'w-5 h-5',
  glow = false,
}) => {
  const rawBase = import.meta.env.BASE_URL || './';
  const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const src = `${baseUrl}app/diamond.webp`;

  if (!glow) {
    return (
      <img
        src={src}
        alt="Diamond"
        className={`inline-block object-contain shrink-0 select-none ${className}`}
        draggable={false}
      />
    );
  }

  return (
    <span className="relative inline-flex items-center justify-center shrink-0">
      <span className="absolute inset-0 rounded-full bg-sky-400/55 blur-[7px] animate-pulse pointer-events-none" />
      <img
        src={src}
        alt="Diamond"
        className={`relative object-contain select-none drop-shadow-[0_0_7px_rgba(56,189,248,0.9)] ${className}`}
        draggable={false}
      />
      <svg
        viewBox="0 0 24 24"
        className="absolute -top-1 -right-1 w-2.5 h-2.5 text-sky-100 drop-shadow-[0_0_4px_rgba(255,255,255,0.95)] animate-pulse pointer-events-none"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z" />
      </svg>
    </span>
  );
};
