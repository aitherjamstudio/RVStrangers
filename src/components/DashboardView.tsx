import React, { useState, useEffect } from 'react';
import { useGameStore } from '../store/useGameStore';
import { api } from '../services/api';
import { 
  Globe, 
  Users, 
  ChevronRight, 
  QrCode, 
  X, 
  Lock 
} from 'lucide-react';

export const DashboardView: React.FC = () => {
  const { 
    setScreen, 
    showToast,
    isGuest,
    loginWithGoogle,
    token
  } = useGameStore();

  const [friends, setFriends] = useState<any[]>([]);

  useEffect(() => {
    if (token) {
      api.getFriends(token).then((res) => {
        if (res && res.success && Array.isArray(res.friends)) {
          setFriends(res.friends);
        }
      });
    } else {
      setFriends([]);
    }
  }, [token]);

  const [showLocalModal, setShowLocalModal] = useState(false);
  const [localModalTab, setLocalModalTab] = useState<'join' | 'create'>('join');
  const [localRoomCode, setLocalRoomCode] = useState('');
  const [showOnlineGuestModal, setShowOnlineGuestModal] = useState(false);

  const handlePlayOnline = () => {
    if (isGuest) {
      setShowOnlineGuestModal(true);
    } else {
      setScreen('matchmaking');
    }
  };

  const handleOpenLocalModal = () => {
    showToast('Local room hosting and joining will be enabled when real-time room support is connected.');
  };

  return (
    <div className="w-full h-[calc(100dvh-8.5rem)] sm:h-[calc(100dvh-9.5rem)] flex flex-col justify-evenly gap-2 sm:gap-3 pt-0.5 pb-2 select-none font-comfortaa overflow-hidden">
      {/* ======================================================== */}
      {/* 1. HERO GAME MODE CARDS (Play Online vs Play Local)      */}
      {/* ======================================================== */}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 shrink-0">
        {/* Play Online Card */}
        <div
          onClick={handlePlayOnline}
          className="group relative overflow-hidden rounded-[26px] px-3 py-3 sm:p-5 bg-gradient-to-b from-[#A342F8] via-[#8B2CE8] to-[#711FD3] border-[4px] border-[#DFADFF]/85 cursor-pointer shadow-[inset_0_3px_0_rgba(255,255,255,0.4),inset_0_-4px_0_rgba(45,8,92,0.45),0_9px_0_#52129E,0_16px_28px_rgba(24,5,54,0.72)] hover:-translate-y-0.5 active:translate-y-1.5 active:shadow-[inset_0_3px_0_rgba(255,255,255,0.35),0_4px_0_#52129E] transition-all h-[clamp(165px,28dvh,225px)] flex flex-col items-center justify-center gap-2 sm:gap-3 text-center"
        >
          {/* Top glossy shine */}
          <div className="absolute inset-x-3 top-1 h-5 rounded-full bg-white/15 blur-[2px] pointer-events-none" />
          {isGuest && (
            <span className="absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded-full bg-black/30 border border-amber-300/50 text-[9px] font-bold text-amber-200 flex items-center gap-1">
              <Lock className="w-2.5 h-2.5" /> Login
            </span>
          )}

          {/* Illustration: Fanned Cards + 3D Globe */}
          <div className="relative w-32 h-24 sm:w-40 sm:h-28 flex items-center justify-center group-hover:scale-105 transition-transform">
            {/* Fanned mini cards */}
            <div className="absolute -translate-x-8 -translate-y-1 -rotate-[22deg] w-9 h-12 sm:w-11 sm:h-14 rounded-lg bg-white/95 border border-purple-200 shadow-md flex items-center justify-center text-rose-500 text-xs font-bold">
              ♥
            </div>
            <div className="absolute -translate-x-4 -translate-y-3 -rotate-[10deg] w-9 h-12 sm:w-11 sm:h-14 rounded-lg bg-white/95 border border-purple-200 shadow-md flex items-center justify-center text-slate-700 text-xs font-bold">
              ♠
            </div>
            <div className="absolute translate-x-4 -translate-y-3 rotate-[10deg] w-9 h-12 sm:w-11 sm:h-14 rounded-lg bg-white/95 border border-purple-200 shadow-md flex items-center justify-center text-rose-500 text-xs font-bold">
              ♦
            </div>
            <div className="absolute translate-x-8 -translate-y-1 rotate-[22deg] w-9 h-12 sm:w-11 sm:h-14 rounded-lg bg-white/95 border border-purple-200 shadow-md flex items-center justify-center text-slate-700 text-xs font-bold">
              ♣
            </div>

            {/* 3D Shaded Globe */}
            <svg viewBox="0 0 80 80" className="relative z-10 w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]">
              <defs>
                <radialGradient id="globeOcean" cx="35%" cy="30%" r="70%">
                  <stop offset="0%" stopColor="#67E8F9" />
                  <stop offset="55%" stopColor="#2563EB" />
                  <stop offset="100%" stopColor="#1E1B4B" />
                </radialGradient>
              </defs>
              <circle cx="40" cy="40" r="32" fill="url(#globeOcean)" stroke="#BAE6FD" strokeWidth="1.5" />
              {/* Continents */}
              <path d="M23 22c5-3 12-2 14 3 2 4-3 7-1 11 2 3 6 4 4 9-2 4-8 6-11 3-3-3-2-8-5-11-3-3-5-10-1-15z" fill="#4ADE80" opacity="0.92" />
              <path d="M46 18c6-2 14 2 16 9 2 6-2 13-7 15-4 2-6-3-9-6-3-3-5-6-3-10 1-3 0-6 3-8z" fill="#34D399" opacity="0.92" />
              <path d="M47 47c4-2 11 0 12 5 1 5-4 11-9 11-4 0-7-5-6-9 0-3 1-5 3-7z" fill="#4ADE80" opacity="0.9" />
              {/* Gloss highlight */}
              <ellipse cx="30" cy="24" rx="11" ry="6" transform="rotate(-25 30 24)" fill="white" opacity="0.28" />
            </svg>
          </div>

          <div className="relative z-10 pb-0.5">
            <h3 className="text-lg sm:text-2xl font-black text-white tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]">Play Online</h3>
            <p className="text-[11px] sm:text-xs font-semibold text-purple-100/95 mt-0.5 leading-snug">
              {isGuest ? 'Sign in to play worldwide' : 'Play with people anywhere'}
            </p>
          </div>
        </div>

        {/* Play Local Card */}
        <div
          onClick={handleOpenLocalModal}
          className="group relative overflow-hidden rounded-[26px] px-3 py-3 sm:p-5 bg-gradient-to-b from-[#FF966E] via-[#FF734F] to-[#F15434] border-[4px] border-[#FFCBB5]/90 cursor-pointer shadow-[inset_0_3px_0_rgba(255,255,255,0.4),inset_0_-4px_0_rgba(130,28,12,0.35),0_9px_0_#B8341B,0_16px_28px_rgba(68,14,10,0.65)] hover:-translate-y-0.5 active:translate-y-1.5 active:shadow-[inset_0_3px_0_rgba(255,255,255,0.35),0_4px_0_#B8341B] transition-all h-[clamp(165px,28dvh,225px)] flex flex-col items-center justify-center gap-2 sm:gap-3 text-center"
        >
          {/* Top glossy shine */}
          <div className="absolute inset-x-3 top-1 h-5 rounded-full bg-white/15 blur-[2px] pointer-events-none" />
          {isGuest && (
            <span className="absolute top-2.5 right-2.5 z-20 px-2 py-0.5 rounded-full bg-black/25 border border-white/30 text-[9px] font-bold text-white">
              Join Only
            </span>
          )}

          {/* Illustration: Friends Group + Fanned Heart Cards */}
          <div className="relative w-32 h-24 sm:w-40 sm:h-28 flex items-center justify-center group-hover:scale-105 transition-transform">
            {/* Group of 4 cute rounded avatars */}
            <div className="flex items-end justify-center -space-x-2 mb-3">
              <div className="w-8 h-9 sm:w-9 sm:h-10 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border-2 border-white shadow-md flex items-center justify-center text-sm sm:text-base">
                🧑🏽
              </div>
              <div className="w-9 h-10 sm:w-10 sm:h-11 rounded-full bg-gradient-to-b from-sky-300 to-blue-500 border-2 border-white shadow-md flex items-center justify-center text-base sm:text-lg -translate-y-2">
                👦🏻
              </div>
              <div className="w-9 h-10 sm:w-10 sm:h-11 rounded-full bg-gradient-to-b from-rose-300 to-pink-500 border-2 border-white shadow-md flex items-center justify-center text-base sm:text-lg -translate-y-2">
                👩🏼
              </div>
              <div className="w-8 h-9 sm:w-9 sm:h-10 rounded-full bg-gradient-to-b from-violet-300 to-purple-600 border-2 border-white shadow-md flex items-center justify-center text-sm sm:text-base">
                🧔🏾
              </div>
            </div>
            {/* Fanned cards in front */}
            <div className="absolute bottom-0 flex items-center justify-center">
              <div className="w-7 h-10 sm:w-8 sm:h-11 -rotate-[14deg] translate-x-1 rounded-lg bg-gradient-to-b from-rose-400 to-red-500 border-2 border-white shadow-md" />
              <div className="relative z-10 w-8 h-11 sm:w-9 sm:h-12 rounded-lg bg-gradient-to-b from-sky-400 to-blue-600 border-2 border-white shadow-lg flex items-center justify-center text-rose-500 text-sm">
                ❤️
              </div>
              <div className="w-7 h-10 sm:w-8 sm:h-11 rotate-[14deg] -translate-x-1 rounded-lg bg-gradient-to-b from-amber-300 to-orange-500 border-2 border-white shadow-md" />
            </div>
          </div>

          <div className="relative z-10 pb-0.5">
            <h3 className="text-lg sm:text-2xl font-black text-white tracking-tight drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]">Play Local</h3>
            <p className="text-[11px] sm:text-xs font-semibold text-orange-50/95 mt-0.5 leading-snug">
              {isGuest ? 'Join nearby game rooms' : 'Play together nearby'}
            </p>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. FRIENDS BANNER                                        */}
      {/* ======================================================== */}
      <div className="shrink-0">
        <div
          onClick={() => setScreen('friends')}
          className="relative overflow-hidden rounded-2xl px-3.5 py-2.5 sm:px-5 sm:py-3 bg-gradient-to-r from-[#1DA89E] via-[#4663B8] to-[#6B43C9] border-[3px] border-white/35 shadow-[inset_0_2px_0_rgba(255,255,255,0.3),0_6px_0_#2D1C66,0_12px_22px_rgba(17,5,40,0.55)] flex items-center justify-between gap-3 cursor-pointer hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_3px_0_#2D1C66] transition-all"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-inner text-lg sm:text-xl">
              👥
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-extrabold text-white leading-tight">Friends</h3>
                {friends.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold text-white">
                    {friends.length}
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-cyan-50/90 truncate mt-0.5">
                Invite &amp; Connect with Friends
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setScreen('friends');
            }}
            className="shrink-0 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-gradient-to-b from-[#34E058] to-[#1EB83D] border border-white/30 text-white font-extrabold text-xs sm:text-sm shadow-[0_3px_0_#14822B] hover:brightness-105 active:translate-y-0.5 transition-all"
          >
            Friends Zone
          </button>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 3. CARD DECKS (Top Played, Premium, Recommended)         */}
      {/* ======================================================== */}
      <div className="shrink-0 space-y-2 pb-1">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-extrabold tracking-tight text-white drop-shadow-sm">
            Card Decks
          </h3>
          <button 
            onClick={() => setScreen('store')}
            className="text-xs sm:text-sm font-bold text-purple-200 hover:text-white flex items-center gap-0.5 transition-colors"
          >
            <span>See All</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
          {/* 1. Top Played */}
          <div
            onClick={() => setScreen('store')}
            className="group relative h-[clamp(132px,21dvh,188px)] rounded-2xl p-1.5 cursor-pointer bg-gradient-to-b from-[#4F359A] to-[#2F1D6B] border-[3px] border-[#9E88F6]/80 hover:border-white/80 shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_7px_0_#1C1047,0_12px_20px_rgba(10,4,28,0.55)] hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_3px_0_#1C1047] transition-all flex flex-col"
          >
            <span className="absolute -top-2 -right-1.5 z-20 text-xl sm:text-2xl drop-shadow-[0_2px_6px_rgba(251,146,60,0.75)]">
              🔥
            </span>
            <div className="w-full h-full rounded-xl border border-white/20 bg-white/[0.04] p-1.5 flex flex-col items-center justify-between text-center">
              <div className="flex-1 flex items-center justify-center relative w-full group-hover:scale-105 transition-transform">
                <div className="w-8 h-11 sm:w-10 sm:h-14 -rotate-[15deg] translate-x-2 rounded-md bg-gradient-to-b from-sky-400 to-blue-600 border-2 border-white shadow flex items-center justify-center text-amber-200 text-xs">
                  ♠
                </div>
                <div className="relative z-10 w-9 h-12 sm:w-11 sm:h-[60px] -translate-y-0.5 rounded-md bg-gradient-to-b from-amber-300 to-orange-500 border-2 border-white shadow-md flex items-center justify-center text-white text-sm font-black">
                  ★
                </div>
                <div className="w-8 h-11 sm:w-10 sm:h-14 rotate-[15deg] -translate-x-2 rounded-md bg-gradient-to-b from-emerald-400 to-green-600 border-2 border-white shadow flex items-center justify-center text-rose-500 text-xs">
                  ♥
                </div>
              </div>
              <h4 className="text-[11px] sm:text-xs font-extrabold text-white leading-tight pb-0.5">
                Top Played
              </h4>
            </div>
          </div>

          {/* 2. Premium */}
          <div
            onClick={() => setScreen('store')}
            className="group relative h-[clamp(132px,21dvh,188px)] rounded-2xl p-1.5 cursor-pointer bg-gradient-to-b from-[#3A2D5C] to-[#20183A] border-[3px] border-[#E7C666] hover:border-[#FDE68A] shadow-[inset_0_2px_0_rgba(255,245,190,0.35),0_7px_0_#9A7624,0_12px_20px_rgba(10,4,28,0.55)] hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_3px_0_#9A7624] transition-all flex flex-col"
          >
            <span className="absolute -top-2.5 -right-1.5 z-20 text-xl sm:text-2xl rotate-[14deg] drop-shadow-[0_2px_6px_rgba(250,204,21,0.75)]">
              👑
            </span>
            <div className="w-full h-full rounded-xl border border-[#E7C666]/45 bg-black/15 p-1.5 flex flex-col items-center justify-between text-center">
              <div className="flex-1 flex items-center justify-center relative w-full group-hover:scale-105 transition-transform">
                <div className="w-8 h-11 sm:w-10 sm:h-14 -rotate-[15deg] translate-x-2 rounded-md bg-gradient-to-b from-[#2A223D] to-[#130E21] border-2 border-[#E7C666] shadow flex items-center justify-center text-[#E7C666] text-[10px]">
                  ●
                </div>
                <div className="relative z-10 w-9 h-12 sm:w-11 sm:h-[60px] -translate-y-0.5 rounded-md bg-gradient-to-b from-[#33274D] to-[#161026] border-2 border-[#F3D77D] shadow-md flex items-center justify-center text-[#F3D77D] text-sm">
                  👑
                </div>
                <div className="w-8 h-11 sm:w-10 sm:h-14 rotate-[15deg] -translate-x-2 rounded-md bg-gradient-to-b from-[#2A223D] to-[#130E21] border-2 border-[#E7C666] shadow flex items-center justify-center text-[#E7C666] text-xs">
                  ♠
                </div>
              </div>
              <h4 className="text-[11px] sm:text-xs font-extrabold text-amber-100 leading-tight pb-0.5">
                Premium
              </h4>
            </div>
          </div>

          {/* 3. Recommended */}
          <div
            onClick={() => setScreen('store')}
            className="group relative h-[clamp(132px,21dvh,188px)] rounded-2xl p-1.5 cursor-pointer bg-gradient-to-b from-[#225280] to-[#123154] border-[3px] border-[#5AC8FA]/85 hover:border-sky-200 shadow-[inset_0_2px_0_rgba(255,255,255,0.28),0_7px_0_#0A203B,0_12px_20px_rgba(10,4,28,0.55)] hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_3px_0_#0A203B] transition-all flex flex-col"
          >
            <span className="absolute -top-2 -right-1.5 z-20 text-xl sm:text-2xl drop-shadow-[0_2px_6px_rgba(250,204,21,0.75)]">
              ✨
            </span>
            <div className="w-full h-full rounded-xl border border-white/20 bg-white/[0.04] p-1.5 flex flex-col items-center justify-between text-center">
              <div className="flex-1 flex items-center justify-center relative w-full group-hover:scale-105 transition-transform">
                <div className="w-8 h-11 sm:w-10 sm:h-14 -rotate-[15deg] translate-x-2 rounded-md bg-gradient-to-b from-purple-400 to-indigo-600 border-2 border-white shadow flex items-center justify-center text-sky-100 text-[10px]">
                  ✦
                </div>
                <div className="relative z-10 w-9 h-12 sm:w-11 sm:h-[60px] -translate-y-0.5 rounded-md bg-gradient-to-b from-pink-400 to-fuchsia-600 border-2 border-white shadow-md flex items-center justify-center text-yellow-200 text-sm">
                  ✦
                </div>
                <div className="w-8 h-11 sm:w-10 sm:h-14 rotate-[15deg] -translate-x-2 rounded-md bg-gradient-to-b from-cyan-400 to-teal-500 border-2 border-white shadow flex items-center justify-center text-yellow-100 text-[10px]">
                  ✦
                </div>
              </div>
              <h4 className="text-[11px] sm:text-xs font-extrabold text-white leading-tight pb-0.5">
                Recommended
              </h4>
            </div>
          </div>
        </div>
      </div>

      {/* Modal: Online Play Restriction for Guests */}
      {showOnlineGuestModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#230C39] p-6 border border-accent/40 text-center space-y-4 shadow-2xl relative">
            <button
              onClick={() => setShowOnlineGuestModal(false)}
              className="absolute top-4 right-4 text-purple-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 rounded-2xl bg-accent/20 text-accent-light flex items-center justify-center mx-auto text-2xl">
              <Globe className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-white">Online Matchmaking</h3>
            <p className="text-xs text-purple-200/80">
              Online play connects you with real players across the globe. Sign in with Google to unlock online rooms, friend lists, and cloud stats.
            </p>
            <div className="p-3.5 rounded-2xl bg-[#140423]/90 border border-purple-500/20 text-left text-xs space-y-2">
              <div className="flex items-center gap-2 text-purple-200">
                <span className="text-emerald-400">✓</span> Play with strangers worldwide
              </div>
              <div className="flex items-center gap-2 text-purple-200">
                <span className="text-emerald-400">✓</span> Add friends & direct chat
              </div>
              <div className="flex items-center gap-2 text-purple-200">
                <span className="text-emerald-400">✓</span> Cloud saved wallet & achievements
              </div>
            </div>
            <div className="space-y-2 pt-2">
              <button
                onClick={async () => {
                  setShowOnlineGuestModal(false);
                  await loginWithGoogle();
                }}
                className="w-full py-3 rounded-full bg-white hover:bg-gray-100 text-[#1F1726] font-bold text-xs shadow-lg flex items-center justify-center gap-2 transition-transform active:scale-95"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                Continue with Google
              </button>
              <button
                onClick={() => setShowOnlineGuestModal(false)}
                className="w-full py-2.5 rounded-full bg-white/5 hover:bg-white/10 text-purple-300 font-semibold text-xs"
              >
                Keep Playing as Guest (Local Only)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Local Multiplayer Room (Join vs Host) */}
      {showLocalModal && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-[#230C39] p-6 border border-orange-400/40 text-center space-y-4 shadow-2xl relative">
            <button
              onClick={() => setShowLocalModal(false)}
              className="absolute top-4 right-4 text-purple-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
            
            {/* Modal Subtabs: Join Room vs Host Room */}
            <div className="flex bg-[#140423] p-1 rounded-2xl border border-white/10 mx-auto max-w-xs">
              <button
                onClick={() => setLocalModalTab('join')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all ${
                  localModalTab === 'join' 
                    ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow' 
                    : 'text-purple-300 hover:text-white'
                }`}
              >
                Join Room
              </button>
              <button
                onClick={() => setLocalModalTab('create')}
                className={`flex-1 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 ${
                  localModalTab === 'create' 
                    ? 'bg-gradient-to-r from-orange-500 to-amber-600 text-white shadow' 
                    : 'text-purple-300 hover:text-white'
                }`}
              >
                {isGuest && <Lock className="w-3 h-3 text-amber-400" />}
                Host Room
              </button>
            </div>

            {localModalTab === 'join' ? (
              // TAB 1: JOIN ROOM (Allowed for Guests and Registered Players)
              <div className="space-y-4 pt-1">
                <div className="w-12 h-12 rounded-2xl bg-orange-500/20 text-orange-400 flex items-center justify-center mx-auto text-2xl">
                  <Users className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Join Local Room</h3>
                  <p className="text-xs text-orange-200/80 mt-1">
                    Enter the 6-character room code from your host or friend nearby.
                  </p>
                </div>
                
                <div className="space-y-2">
                  <input
                    type="text"
                    value={localRoomCode}
                    onChange={(e) => setLocalRoomCode(e.target.value.toUpperCase())}
                    placeholder="e.g. LOCAL1"
                    maxLength={6}
                    className="w-full text-center tracking-widest text-lg font-bold py-3 px-4 rounded-2xl bg-[#140423] border border-orange-400/40 text-amber-300 placeholder-purple-400/40 focus:outline-none focus:border-orange-400"
                  />
                  <p className="text-[10px] text-purple-300/70">
                    Make sure your device is connected to the same Wi-Fi or hotspot.
                  </p>
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setShowLocalModal(false)}
                    className="flex-1 py-2.5 rounded-full bg-white/5 border border-white/10 text-xs text-gray-300 font-bold hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      if (!localRoomCode.trim()) {
                        showToast('Please enter a room code');
                        return;
                      }
                      setShowLocalModal(false);
                      setScreen('game');
                      showToast(`Joined Local Room: ${localRoomCode.trim()}! 🎴`);
                    }}
                    className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-md"
                  >
                    Join Match
                  </button>
                </div>
              </div>
            ) : isGuest ? (
              // TAB 2: HOST ROOM - GUEST LOCKED
              <div className="space-y-4 pt-1">
                <div className="w-12 h-12 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto text-2xl">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">Hosting Reserved</h3>
                  <p className="text-xs text-amber-200/80 mt-1">
                    Guests may only join existing rooms. Sign in with Google to host and customize local multiplayer sessions.
                  </p>
                </div>
                <div className="space-y-2 pt-2">
                  <button
                    onClick={async () => {
                      setShowLocalModal(false);
                      await loginWithGoogle();
                    }}
                    className="w-full py-2.5 rounded-full bg-white hover:bg-gray-100 text-[#1F1726] font-bold text-xs shadow-md flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    Continue with Google
                  </button>
                  <button
                    onClick={() => setLocalModalTab('join')}
                    className="w-full py-2 rounded-full bg-white/5 hover:bg-white/10 text-orange-200 text-xs font-semibold"
                  >
                    Switch to Join Room
                  </button>
                </div>
              </div>
            ) : (
              // TAB 2: HOST ROOM - REGISTERED HOST
              <div className="space-y-4 pt-1">
                <div className="w-12 h-12 rounded-2xl bg-orange-500/20 text-orange-400 flex items-center justify-center mx-auto text-2xl">
                  <QrCode className="w-6 h-6" />
                </div>
                <h3 className="text-base font-extrabold text-white">Host Local Room</h3>
                <p className="text-xs text-orange-200/80">
                  Friends on the same Wi-Fi can scan this QR or enter the code to join.
                </p>
                <div className="w-32 h-32 bg-white rounded-2xl p-2 mx-auto shadow-md">
                  <img 
                    src="https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=RVSTRANGERS_LOCAL_ROOM_ABCD" 
                    alt="Room QR" 
                    className="w-full h-full"
                  />
                </div>
                <div>
                  <span className="text-[11px] text-purple-300/80">Room Code:</span>
                  <div className="text-xl font-black text-amber-300 tracking-widest mt-0.5">LOCAL1</div>
                </div>
                <div className="flex gap-2 pt-2">
                  <button
                    onClick={() => setShowLocalModal(false)}
                    className="flex-1 py-2.5 rounded-full bg-white/5 border border-white/10 text-xs text-gray-300 font-bold hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={() => {
                      setShowLocalModal(false);
                      setScreen('game');
                      showToast('Local Room LOCAL1 opened! Waiting for players...');
                    }}
                    className="flex-1 py-2.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-600 text-white font-bold text-xs shadow-md"
                  >
                    Start Room
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
