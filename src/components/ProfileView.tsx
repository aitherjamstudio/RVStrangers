import React, { useEffect, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { api } from '../services/api';
import { resolveAvatarUrl } from '../utils/avatars';
import {
  ArrowLeft,
  Copy,
  Share2,
  UserCog,
  LogOut,
  ShieldAlert,
  Layers,
  Globe,
} from 'lucide-react';

interface OwnedDeckSummary {
  id: string;
  title: string;
  cardCount: number;
  icon: string;
}

export const ProfileView: React.FC = () => {
  const {
    setScreen,
    currentUser,
    isGuest,
    token,
    logout,
    loginWithGoogle,
    showToast,
  } = useGameStore();

  const [friendsCount, setFriendsCount] = useState(0);
  const [ownedDecks, setOwnedDecks] = useState<OwnedDeckSummary[]>([]);

  useEffect(() => {
    if (token) {
      api.getFriends(token).then((res) => {
        if (res && res.success && Array.isArray(res.friends)) {
          setFriendsCount(res.friends.length);
        }
      });
    } else {
      setFriendsCount(0);
    }

    api.getMyCards(token).then((res) => {
      if (res && res.success && Array.isArray(res.decks)) {
        const unlocked = res.decks
          .filter((d: any) => d.is_unlocked === 1)
          .map((d: any) => ({
            id: d.id,
            title: d.title,
            cardCount: d.card_count || 30,
            icon: d.icon || '🎴',
          }));
        setOwnedDecks(unlocked);
      }
    });
  }, [token]);

  const totalOwnedCards = ownedDecks.reduce((sum, d) => sum + d.cardCount, 0);
  const handleText = `@${currentUser?.handle || 'player'}`;

  const handleCopyUsername = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(handleText);
      }
      showToast(`Copied ${handleText}`);
    } catch {
      showToast(`Username: ${handleText}`);
    }
  };

  const handleShareProfile = async () => {
    const shareText = `Add me on RVStrangers! ${handleText}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${currentUser?.name || 'RVStrangers'} (${handleText})`,
          text: shareText,
        });
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      showToast('Profile link & handle copied!');
    } catch {
      showToast(`Handle: ${handleText}`);
    }
  };

  return (
    <div className="w-full max-w-md sm:max-w-2xl mx-auto h-[calc(100dvh-8.5rem)] sm:h-[calc(100dvh-9.5rem)] flex flex-col justify-start gap-2.5 sm:gap-3 pt-1 pb-2 select-none font-comfortaa overflow-hidden">
      {/* 1. Top Handle Bar (Back + @username + Copy Username) */}
      <div className="flex items-center justify-between py-1 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setScreen('dashboard')}
            className="w-9 h-9 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-purple-200 hover:bg-white/10 transition-all shrink-0"
            aria-label="Back to Play"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
              {handleText}
            </h2>
            {isGuest && (
              <span className="px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-[9px] font-bold text-amber-300 shrink-0">
                Guest
              </span>
            )}
          </div>
        </div>

        <button
          onClick={handleCopyUsername}
          className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-purple-100 text-[11px] font-bold flex items-center gap-1.5 transition-all active:scale-95 shrink-0"
          title="Copy username"
        >
          <Copy className="w-3.5 h-3.5" />
          <span>Copy</span>
        </button>
      </div>

      {/* 2. White Profile Details Card */}
      <div className="rounded-3xl bg-white text-[#1F1726] p-3.5 sm:p-4 shadow-[0_14px_34px_rgba(10,3,26,0.5)] border border-white/80 space-y-2.5 shrink-0">
        {/* Avatar + 3 Stats Row */}
        <div className="flex items-center justify-between gap-3">
          <div className="relative shrink-0">
            <div className="p-[3px] rounded-full bg-gradient-to-tr from-[#38E1FF] via-[#A855F7] to-[#EC4899] shadow-md">
              <img
                src={resolveAvatarUrl(currentUser?.avatar)}
                alt={currentUser?.name || 'Player'}
                className="w-16 h-16 sm:w-20 sm:h-20 rounded-full object-cover bg-[#180B33] border-2 border-white"
              />
            </div>
            <span
              className={`absolute bottom-0.5 right-0.5 w-3.5 h-3.5 ${
                isGuest ? 'bg-amber-400' : 'bg-[#22C55E]'
              } border-2 border-white rounded-full`}
            />
          </div>

          <div className="flex-1 grid grid-cols-3 gap-1.5 sm:gap-2 text-center">
            <button
              onClick={() => setScreen('my-cards')}
              className="py-1.5 sm:py-2 rounded-2xl bg-purple-50 hover:bg-purple-100/80 border border-purple-200/70 transition-all"
            >
              <div className="text-sm sm:text-lg font-black text-[#1F1726] leading-tight">
                {ownedDecks.length}
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-purple-700/80">
                Decks
              </div>
            </button>

            <button
              onClick={() => setScreen('friends')}
              className="py-1.5 sm:py-2 rounded-2xl bg-purple-50 hover:bg-purple-100/80 border border-purple-200/70 transition-all"
            >
              <div className="text-sm sm:text-lg font-black text-[#1F1726] leading-tight">
                {friendsCount}
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-purple-700/80">
                Friends
              </div>
            </button>

            <button
              onClick={() => setScreen('my-cards')}
              className="py-1.5 sm:py-2 rounded-2xl bg-purple-50 hover:bg-purple-100/80 border border-purple-200/70 transition-all"
            >
              <div className="text-sm sm:text-lg font-black text-[#1F1726] leading-tight">
                {totalOwnedCards}
              </div>
              <div className="text-[10px] sm:text-xs font-bold text-purple-700/80">
                Cards
              </div>
            </button>
          </div>
        </div>

        {/* Name & Region */}
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm sm:text-base font-black text-[#1F1726] truncate">
            {currentUser?.name || 'Guest Player'}
          </h3>
          {(currentUser?.country || currentUser?.language) && (
            <span className="inline-flex items-center gap-1 text-[10px] sm:text-xs font-bold text-slate-600 shrink-0">
              <Globe className="w-3 h-3 text-purple-600" />
              {currentUser?.country || currentUser?.language}
            </span>
          )}
        </div>

        {/* About & Interests */}
        <div className="p-2.5 sm:p-3 rounded-2xl bg-[#F6F1FF] border border-purple-200/70">
          <span className="text-[10px] font-extrabold uppercase tracking-wider text-purple-700">
            About
          </span>
          <p className="text-xs text-[#2D223B] mt-0.5 line-clamp-2 leading-snug">
            {currentUser?.bio?.trim()
              ? currentUser.bio
              : 'Ready for deep conversations and fun card matches! 🎴'}
          </p>
          {currentUser?.interests && currentUser.interests.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5">
              {currentUser.interests.slice(0, 4).map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full bg-purple-600/10 border border-purple-400/30 text-[10px] font-bold text-purple-800"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 3. Action Buttons: Row 1 (Edit + Share Profile), Row 2 (Log Out) */}
      <div className="space-y-2 shrink-0">
        <div className="grid grid-cols-2 gap-2.5">
          {isGuest ? (
            <button
              onClick={() => loginWithGoogle()}
              className="py-2.5 px-3 rounded-xl bg-white hover:bg-gray-100 text-[#1F1726] font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md active:scale-95 transition-all"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>Sign In</span>
            </button>
          ) : (
            <button
              onClick={() => setScreen('profile-setup')}
              className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#8B2CE8] to-[#C026D3] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md hover:brightness-110 active:scale-95 transition-all"
            >
              <UserCog className="w-3.5 h-3.5 shrink-0" />
              <span>Edit Profile</span>
            </button>
          )}

          <button
            onClick={handleShareProfile}
            className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
          >
            <Share2 className="w-3.5 h-3.5 shrink-0" />
            <span>Share Profile</span>
          </button>
        </div>

        <button
          onClick={logout}
          className="w-full py-2.5 px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/45 text-rose-200 font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
        >
          <LogOut className="w-3.5 h-3.5 shrink-0" />
          <span>{isGuest ? 'Exit Guest Session' : 'Log Out'}</span>
        </button>
      </div>

      {/* 4. Owned Decks (Closer below actions) */}
      <div className="space-y-1.5 shrink-0">
        <div className="flex items-center justify-between px-0.5">
          <span className="text-[11px] sm:text-xs font-extrabold text-white flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-purple-300" />
            Owned Decks ({ownedDecks.length})
          </span>
          <button
            onClick={() => setScreen('my-cards')}
            className="text-[11px] font-bold text-purple-200 hover:text-white transition-colors"
          >
            See All &gt;
          </button>
        </div>

        {ownedDecks.length === 0 ? (
          <div
            onClick={() => setScreen('store')}
            className="h-[clamp(76px,12dvh,106px)] rounded-2xl bg-[#1A0D33]/85 border border-white/15 hover:border-purple-400/50 flex flex-col items-center justify-center text-center cursor-pointer transition-all px-4"
          >
            <span className="text-lg mb-0.5">🃏</span>
            <span className="text-xs font-bold text-white">Explore &amp; Unlock Card Decks</span>
            <span className="text-[10px] text-purple-200/70">Visit Store to add decks to your collection</span>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {ownedDecks.slice(0, 3).map((deck) => (
              <div
                key={deck.id}
                onClick={() => setScreen('my-cards')}
                className="h-[clamp(80px,13dvh,114px)] rounded-2xl p-2 cursor-pointer bg-gradient-to-b from-[#332266] to-[#1A123A] border-2 border-purple-400/40 hover:border-white/60 shadow-md flex flex-col items-center justify-between text-center transition-all hover:-translate-y-0.5"
              >
                <span className="text-[9px] font-bold text-purple-200/75">{deck.cardCount} cards</span>
                <span className="text-xl sm:text-2xl">{deck.icon}</span>
                <span className="text-[10px] sm:text-xs font-extrabold text-white line-clamp-1 leading-tight">
                  {deck.title}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
