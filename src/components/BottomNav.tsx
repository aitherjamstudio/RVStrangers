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
      id: 'settings' as const,
      label: 'Settings',
      beforeIcon: `${baseUrl}app/settings_before.webp`,
      afterIcon: `${baseUrl}app/settings_after.webp`,
    },
  ];

  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 flex justify-center pointer-events-none">
      <div className="w-full max-w-md sm:max-w-xl md:max-w-2xl bg-[#1A1444]/95 backdrop-blur-2xl border-t border-x border-white/15 rounded-t-3xl shadow-[0_-8px_30px_rgba(7,3,22,0.75)] px-3 sm:px-7 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] flex items-end justify-between pointer-events-auto overflow-visible">
        {tabs.map(({ id, label, beforeIcon, afterIcon }) => {
          const isActive = currentScreen === id;
          return (
            <button
              key={id}
              onClick={() => setScreen(id)}
              className={`relative flex flex-col items-center justify-end transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] px-3.5 sm:px-5 pb-1.5 pt-1 rounded-2xl overflow-visible ${
                isActive
                  ? 'bg-gradient-to-b from-[#38E1FF] via-[#9D50FF] to-[#EC4899] text-white border-2 border-white/40 shadow-[inset_0_2px_0_rgba(255,255,255,0.45),0_5px_0_#7E22CE,0_10px_20px_rgba(236,72,153,0.45)] -translate-y-1'
                  : 'text-purple-200/75 hover:text-white hover:bg-white/5 pt-2'
              }`}
            >
              <img
                src={isActive ? afterIcon : beforeIcon}
                alt={label}
                className={`object-contain select-none transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)] ${
                  isActive
                    ? 'w-11 h-11 sm:w-12 sm:h-12 -mt-6 mb-0.5 scale-110 drop-shadow-[0_6px_12px_rgba(12,4,32,0.55)]'
                    : 'w-6 h-6 sm:w-7 sm:h-7 mb-1 scale-100 opacity-85'
                }`}
                draggable={false}
              />
              <span className={`text-[10px] sm:text-xs tracking-tight leading-none ${isActive ? 'font-black drop-shadow-sm' : 'font-bold'}`}>
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
