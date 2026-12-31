import React from 'react';

interface CoinIconProps {
  className?: string;
}

export const CoinIcon: React.FC<CoinIconProps> = ({ className = 'w-5 h-5' }) => {
  const rawBase = import.meta.env.BASE_URL || './';
  const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const src = `${baseUrl}app/coin.webp`;

  return (
    <img
      src={src}
      alt="Coin"
      className={`inline-block object-contain shrink-0 select-none ${className}`}
      draggable={false}
    />
  );
};
