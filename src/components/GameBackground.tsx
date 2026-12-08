import React from 'react';

interface FloatingCardProps {
  className: string;
  suit: 'heart' | 'diamond' | 'club' | 'spade';
  suitColor: string;
  blurred?: boolean;
}

const SuitIcon: React.FC<{ suit: FloatingCardProps['suit']; color: string }> = ({ suit, color }) => {
  switch (suit) {
    case 'heart':
      return (
        <svg viewBox="0 0 32 32" className="w-9 h-9 sm:w-11 sm:h-11" fill={color}>
          <path d="M16 27.5s-9.8-6.2-12.5-11.6C1.4 11.7 3.5 6.5 8.3 5.5c2.9-.6 5.8.7 7.7 3.1 1.9-2.4 4.8-3.7 7.7-3.1 4.8 1 6.9 6.2 4.8 10.4C25.8 21.3 16 27.5 16 27.5z" />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 32 32" className="w-9 h-9 sm:w-11 sm:h-11" fill={color}>
          <path d="M16 3.5L26.5 16 16 28.5 5.5 16 16 3.5z" />
        </svg>
      );
    case 'spade':
      return (
        <svg viewBox="0 0 32 32" className="w-9 h-9 sm:w-11 sm:h-11" fill={color}>
          <path d="M16 3.5C11 9.2 4.5 13.7 4.5 19.2c0 3.5 2.7 6 6 6 2 0 3.7-.9 4.7-2.3-.2 2.4-1 4.5-2.7 5.6h7c-1.7-1.1-2.5-3.2-2.7-5.6 1 1.4 2.7 2.3 4.7 2.3 3.3 0 6-2.5 6-6C27.5 13.7 21 9.2 16 3.5z" />
        </svg>
      );
    case 'club':
      return (
        <svg viewBox="0 0 32 32" className="w-9 h-9 sm:w-11 sm:h-11" fill={color}>
          <path d="M16 4.5a5.2 5.2 0 0 0-5.2 5.2c0 1.4.5 2.6 1.4 3.6a5.3 5.3 0 0 0-7.7 4.7 5.3 5.3 0 0 0 5.3 5.3c1.9 0 3.6-1 4.5-2.5-.2 2.6-1 4.8-2.6 6h8.6c-1.6-1.2-2.4-3.4-2.6-6 .9 1.5 2.6 2.5 4.5 2.5a5.3 5.3 0 0 0 5.3-5.3 5.3 5.3 0 0 0-7.7-4.7c.9-1 1.4-2.2 1.4-3.6A5.2 5.2 0 0 0 16 4.5z" />
        </svg>
      );
  }
};

const Sparkle: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M12 1.5C12.8 7.5 16.5 11.2 22.5 12C16.5 12.8 12.8 16.5 12 22.5C11.2 16.5 7.5 12.8 1.5 12C7.5 11.2 11.2 7.5 12 1.5Z" />
  </svg>
);

const FloatingHeart: React.FC<{ className: string }> = ({ className }) => (
  <svg viewBox="0 0 32 32" className={className} fill="currentColor" aria-hidden="true">
    <path d="M16 27.5s-9.8-6.2-12.5-11.6C1.4 11.7 3.5 6.5 8.3 5.5c2.9-.6 5.8.7 7.7 3.1 1.9-2.4 4.8-3.7 7.7-3.1 4.8 1 6.9 6.2 4.8 10.4C25.8 21.3 16 27.5 16 27.5z" />
  </svg>
);

const FloatingCard: React.FC<FloatingCardProps> = ({ className, suit, suitColor, blurred }) => (
  <div
    className={`absolute w-24 h-32 sm:w-28 sm:h-36 rounded-2xl border border-white/15 bg-white/[0.06] backdrop-blur-[1px] flex items-center justify-center shadow-[0_8px_30px_rgba(0,0,0,0.18)] ${
      blurred ? 'blur-[2.2px] opacity-65' : 'opacity-90'
    } ${className}`}
    aria-hidden="true"
  >
    <SuitIcon suit={suit} color={suitColor} />
  </div>
);

export const GameBackground: React.FC = () => {
  return (
    <div
      className="fixed inset-0 pointer-events-none select-none overflow-hidden z-0"
      style={{
        background:
          'linear-gradient(180deg, #130624 0%, #1d0936 28%, #2c0e50 56%, #45157d 80%, #611eb2 100%)',
      }}
      aria-hidden="true"
    >
      {/* Bottom ambient violet glow */}
      <div
        className="absolute -bottom-24 -left-16 w-[28rem] h-[28rem] sm:w-[38rem] sm:h-[38rem] rounded-full blur-[110px]"
        style={{ background: 'radial-gradient(circle, rgba(168, 85, 247, 0.36) 0%, rgba(126, 34, 206, 0) 70%)' }}
      />
      <div
        className="absolute -top-24 right-0 w-80 h-80 sm:w-[28rem] sm:h-[28rem] rounded-full blur-[120px]"
        style={{ background: 'radial-gradient(circle, rgba(109, 40, 217, 0.2) 0%, rgba(19, 6, 36, 0) 70%)' }}
      />

      {/* Top Floating Cards */}
      <FloatingCard
        suit="diamond"
        suitColor="rgba(226, 88, 108, 0.72)"
        className="-top-12 left-[24%] sm:left-[30%] rotate-[15deg]"
      />
      <FloatingCard
        suit="heart"
        suitColor="rgba(232, 84, 102, 0.8)"
        className="top-[11%] -left-9 sm:left-[4%] -rotate-[18deg]"
      />
      <FloatingCard
        suit="club"
        suitColor="rgba(226, 210, 255, 0.42)"
        blurred
        className="top-[16%] -right-8 sm:right-[6%] rotate-[24deg]"
      />

      {/* Bottom Floating Cards */}
      <FloatingCard
        suit="club"
        suitColor="rgba(235, 222, 255, 0.42)"
        blurred
        className="bottom-[12%] -left-8 sm:left-[5%] rotate-[22deg]"
      />
      <FloatingCard
        suit="spade"
        suitColor="rgba(226, 210, 255, 0.52)"
        className="bottom-[8%] -right-4 sm:right-[6%] -rotate-[24deg]"
      />
      <FloatingCard
        suit="heart"
        suitColor="rgba(244, 96, 152, 0.75)"
        className="-bottom-14 left-[28%] sm:left-[34%] rotate-[14deg]"
      />

      {/* Floating Hearts */}
      <FloatingHeart className="absolute top-[10%] right-[20%] sm:right-[24%] w-7 h-7 sm:w-8 sm:h-8 text-[#7c35a8]/75 rotate-[22deg]" />
      <FloatingHeart className="absolute bottom-[30%] left-[14%] sm:left-[18%] w-4 h-4 text-[#9f5bd6]/45 -rotate-[18deg]" />
      <FloatingHeart className="absolute bottom-[10%] left-[42%] sm:left-[45%] w-6 h-6 sm:w-7 sm:h-7 text-[#db4c92]/75 -rotate-[14deg]" />

      {/* 4-Point Sparkles */}
      <Sparkle className="absolute top-[7%] left-[8%] w-3.5 h-3.5 text-purple-200/35" />
      <Sparkle className="absolute top-[19%] left-[38%] sm:left-[36%] w-7 h-7 sm:w-8 sm:h-8 text-purple-200/30" />
      <Sparkle className="absolute top-[33%] left-[16%] sm:left-[20%] w-4 h-4 text-purple-200/25" />
      <Sparkle className="absolute top-[32%] right-[14%] sm:right-[18%] w-3.5 h-3.5 text-purple-200/30" />
      <Sparkle className="absolute bottom-[25%] right-[18%] sm:right-[22%] w-6 h-6 sm:w-7 sm:h-7 text-purple-200/35" />
      <Sparkle className="absolute bottom-[9%] left-[13%] sm:left-[17%] w-3.5 h-3.5 text-purple-200/45" />
      <Sparkle className="absolute bottom-[6%] right-[13%] sm:right-[16%] w-3 h-3 text-purple-200/35" />
    </div>
  );
};
