import React from 'react';
import { useGameStore } from '../store/useGameStore';

export const BottomNav: React.FC = () => {
  const { currentScreen, setScreen } = useGameStore();
  const rawBase = import.meta.env.BASE_URL || './';
  const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  const tabs = [
    {
      id: 'dashboard' as const,
      label: 'Play',
      beforeIcon: `${baseUrl}app/play_before.webp`,
      afterIcon: `${baseUrl}app/play_after.webp`,
    },
    {
      id: 'my-cards' as const,
      label: 'My Cards',
      beforeIcon: `${baseUrl}app/card_before.webp`,
      afterIcon: `${baseUrl}app/card_after.webp`,
    },
    {
      id: 'store' as const,
      label: 'Store',
      beforeIcon: `${baseUrl}app/store_before.webp`,
      afterIcon: `${baseUrl}app/store_after.webp`,
    },
    {
      id: 'friends' as const,
      label: 'Settings',
      beforeIcon: `${baseUrl}app/settings_before.webp`,
      afterIcon: `${baseUrl}app/settings_after.webp`,
    },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none pb-2.5 sm:pb-3.5 px-3">
      <div className="w-full max-w-md sm:max-w-xl md:max-w-2xl bg-[#1A1444]/95 backdrop-blur-2xl border border-white/15 rounded-3xl shadow-[0_10px_30px_rgba(7,3,22,0.75)] px-3 sm:px-7 py-2 flex items-center justify-between pointer-events-auto transition-all">
        {tabs.map(({ id, label, beforeIcon, afterIcon }) => {
          const isActive = currentScreen === id;
          return (
            <button
              key={id}
              onClick={() => setScreen(id)}
              className={`flex flex-col items-center gap-1 transition-all px-3 sm:px-5 py-1 rounded-2xl ${
                isActive
                  ? 'bg-gradient-to-br from-[#34D8F5] via-[#A855F7] to-[#EC4899] text-white shadow-[0_6px_18px_rgba(236,72,153,0.45)] -translate-y-1.5 border border-white/30'
                  : 'text-purple-200/70 hover:text-white hover:bg-white/5'
              }`}
            >
              <img
                src={isActive ? afterIcon : beforeIcon}
                alt={label}
                className="w-6 h-6 sm:w-7 sm:h-7 object-contain select-none"
                draggable={false}
              />
              <span className="text-[10px] sm:text-xs font-extrabold tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
