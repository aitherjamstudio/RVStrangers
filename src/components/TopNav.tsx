import React from 'react';
import { useGameStore } from '../store/useGameStore';
import { resolveAvatarUrl } from '../utils/avatars';
import { MessageSquare, Bell } from 'lucide-react';
import { Coin3D } from './Coin3D';

export const TopNav: React.FC = () => {
  const { setScreen, coins, diamonds, showToast, currentUser, isGuest, loginWithGoogle } = useGameStore();

  return (
    <header className="sticky top-0 z-30 w-full bg-transparent backdrop-blur-md py-2.5 sm:py-3 flex items-center justify-between gap-2 select-none transition-all">
      {/* Left: User Avatar (Profile Button) */}
      <button 
        onClick={() => setScreen('friends')}
        className="flex items-center gap-2 cursor-pointer group focus:outline-none shrink-0"
        title={currentUser ? `${currentUser.name} (@${currentUser.handle})` : "View Profile"}
        aria-label="View Profile"
      >
        <div className="relative">
          <img 
            src={resolveAvatarUrl(currentUser?.avatar)} 
            alt={currentUser?.name || "Player"} 
            className="w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover bg-[#2D509E] p-0.5 border-2 border-[#6EA8FF] shadow-[0_3px_12px_rgba(79,142,247,0.45)] group-hover:scale-105 active:scale-95 transition-all"
          />
          <span className={`absolute bottom-0 right-0 w-3.5 h-3.5 ${isGuest ? 'bg-amber-400' : 'bg-[#22C55E]'} border-2 border-[#140724] rounded-full shadow`} />
        </div>
        {isGuest && (
          <span className="text-[9px] px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 font-bold hidden sm:inline">
            GUEST
          </span>
        )}
      </button>

      {/* Right: Currencies & Action Badges in one horizontal line */}
      <div className="flex items-center gap-1.5 sm:gap-2.5">
        {/* Coin Wallet Pill */}
        <button 
          onClick={() => setScreen('store')}
          className="flex items-center gap-1.5 pl-1 pr-1.5 sm:pl-1.5 sm:pr-2 py-0.5 sm:py-1 rounded-full bg-[#1C1540]/90 border border-white/15 text-xs sm:text-sm font-extrabold text-white hover:border-amber-300/60 transition-all shadow-md hover:scale-105 active:scale-95 shrink-0"
          title="Store & Coins"
        >
          <Coin3D className="w-6 h-6 sm:w-7 sm:h-7" />
          <span className="font-comfortaa px-0.5">{coins.toLocaleString()}</span>
          <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gradient-to-b from-[#34E058] to-[#1EB83D] text-white font-black text-[11px] sm:text-xs flex items-center justify-center shadow-sm leading-none">
            +
          </span>
        </button>

        {/* Diamond Wallet Pill */}
        <button 
          onClick={() => setScreen('store')}
          className="flex items-center gap-1.5 pl-2 pr-1.5 sm:pl-2.5 sm:pr-2 py-1 rounded-full bg-[#1C1540]/90 border border-white/15 text-xs sm:text-sm font-extrabold text-white hover:border-sky-300/60 transition-all shadow-md hover:scale-105 active:scale-95 shrink-0"
          title="Buy Diamonds"
        >
          <span className="relative inline-flex items-center justify-center">
            <span className="absolute inset-0 rounded-full bg-sky-400/55 blur-[7px] animate-pulse pointer-events-none" />
            <span className="relative text-sm sm:text-base leading-none drop-shadow-[0_0_7px_rgba(56,189,248,0.9)]">
              💎
            </span>
            <svg
              viewBox="0 0 24 24"
              className="absolute -top-1 -right-1 w-2.5 h-2.5 text-sky-100 drop-shadow-[0_0_4px_rgba(255,255,255,0.95)] animate-pulse pointer-events-none"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 1L14.5 9.5L23 12L14.5 14.5L12 23L9.5 14.5L1 12L9.5 9.5L12 1Z" />
            </svg>
          </span>
          <span className="font-comfortaa px-0.5">{diamonds.toLocaleString()}</span>
          <span className="w-4 h-4 sm:w-5 sm:h-5 rounded-full bg-gradient-to-b from-[#34E058] to-[#1EB83D] text-white font-black text-[11px] sm:text-xs flex items-center justify-center shadow-sm leading-none">
            +
          </span>
        </button>

        {/* Action Badges Group */}
        <div className="flex items-center gap-1 sm:gap-1.5">
          {/* Chat Icon */}
          <button 
            onClick={() => {
              if (isGuest) {
                loginWithGoogle();
                return;
              }
              setScreen('friends');
            }}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#241C4F]/90 border border-white/15 flex items-center justify-center text-purple-100 hover:bg-[#31266A] hover:text-white transition-all shadow-md hover:scale-105 active:scale-95 shrink-0"
            title="Messages"
            aria-label="Messages"
          >
            <MessageSquare className="w-4 h-4" />
          </button>

          {/* Notifications Icon */}
          <button 
            onClick={() => {
              if (isGuest) {
                showToast('Notifications are reserved for registered players.');
                return;
              }
              showToast('No new notifications.');
            }}
            className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#241C4F]/90 border border-white/15 flex items-center justify-center text-amber-400 hover:bg-[#31266A] hover:text-amber-300 transition-all shadow-md hover:scale-105 active:scale-95 shrink-0"
            title="Notifications"
            aria-label="Notifications"
          >
            <Bell className="w-4 h-4 fill-amber-400/90" />
          </button>
        </div>
      </div>
    </header>
  );
};
