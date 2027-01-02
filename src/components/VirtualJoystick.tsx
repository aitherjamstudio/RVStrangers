import React, { useRef, useState } from 'react';

export interface VirtualJoystickProps {
  label: string;
  icon?: React.ReactNode;
  accentClass?: string;
  onChange: (nx: number, ny: number) => void;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  label,
  icon,
  accentClass = 'from-[#9D50FF] to-[#38E1FF]',
  onChange,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const maxRadius = 34;

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    onChange(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={resetStick}
      className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#140B24]/65 border-2 ${
        active ? 'border-[#38E1FF]/80 bg-[#1A0E30]/80' : 'border-white/20'
      } backdrop-blur-md shadow-2xl relative flex items-center justify-center touch-none select-none transition-colors`}
    >
      <div className="w-16 h-16 rounded-full border border-white/10 pointer-events-none" />
      <div
        style={{
          transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
        }}
        className={`absolute w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br ${accentClass} border-2 border-white/75 shadow-[0_4px_18px_rgba(56,225,255,0.45)] flex flex-col items-center justify-center pointer-events-none ${
          active ? 'scale-105' : 'transition-transform duration-150'
        }`}
      >
        {icon}
        <span className="text-[8px] sm:text-[9px] font-black text-white tracking-wider leading-none mt-0.5">
          {label}
        </span>
      </div>
    </div>
  );
};
