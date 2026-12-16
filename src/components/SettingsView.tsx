import React, { useEffect, useState } from 'react';
import { useGameStore, GameSettings } from '../store/useGameStore';
import { resolveAvatarUrl } from '../utils/avatars';
import {
  ArrowLeft,
  Volume2,
  Music,
  Vibrate,
  Sparkles,
  Timer,
  Bell,
  Globe,
  UserCog,
  LogOut,
  ShieldAlert,
  Share2,
  Download,
} from 'lucide-react';

interface SettingToggleRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  enabled: boolean;
  onToggle: () => void;
}

const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  icon,
  title,
  description,
  enabled,
  onToggle,
}) => (
  <div
    onClick={onToggle}
    className="p-3.5 sm:p-4 rounded-2xl bg-[#1A0D33]/85 border border-white/10 hover:border-purple-400/35 flex items-center justify-between gap-3 cursor-pointer transition-all"
  >
    <div className="flex items-center gap-3 min-w-0">
      <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/25 text-purple-200 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <h4 className="text-xs sm:text-sm font-extrabold text-white leading-tight">{title}</h4>
        <p className="text-[11px] text-purple-200/70 truncate mt-0.5">{description}</p>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={enabled}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={`relative w-12 h-7 rounded-full transition-colors shrink-0 border ${
        enabled
          ? 'bg-gradient-to-r from-[#34E058] to-[#1EB83D] border-emerald-300/60'
          : 'bg-white/10 border-white/15'
      }`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-5.5 h-5.5 w-[22px] h-[22px] rounded-full bg-white shadow-md transition-transform ${
          enabled ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const SettingsView: React.FC = () => {
  const {
    setScreen,
    currentUser,
    isGuest,
    gameSettings,
    updateGameSettings,
    loginWithGoogle,
    logout,
    showToast,
  } = useGameStore();

  const [canInstallPwa, setCanInstallPwa] = useState(() => Boolean((window as any).__rvInstallPrompt));

  useEffect(() => {
    const onInstallReady = () => setCanInstallPwa(true);
    window.addEventListener('rv-install-available', onInstallReady);
    return () => window.removeEventListener('rv-install-available', onInstallReady);
  }, []);

  const handleInstallPwa = async () => {
    const promptEvent = (window as any).__rvInstallPrompt;
    if (!promptEvent) {
      showToast('Use your browser menu -> "Add to Home Screen" / "Install App".');
      return;
    }
    promptEvent.prompt();
    const choice = await promptEvent.userChoice.catch(() => null);
    if (choice?.outcome === 'accepted') {
      (window as any).__rvInstallPrompt = null;
      setCanInstallPwa(false);
      showToast('Installing RVStrangers...');
    }
  };

  const handleToggle = (key: keyof GameSettings, label: string) => {
    const next = !gameSettings[key];
    updateGameSettings({ [key]: next });
    showToast(`${label} ${next ? 'enabled' : 'disabled'}`);
  };

  const handleShareProfile = async () => {
    const shareText = `Play RVStrangers with me! Handle: @${currentUser?.handle || 'player'}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      showToast('Profile info copied!');
    } catch {
      showToast('Profile info ready to share!');
    }
  };

  return (
    <div className="w-full max-w-md sm:max-w-2xl lg:max-w-3xl mx-auto space-y-5 pb-28 pt-2 transition-all font-comfortaa select-none">
      {/* Header */}
      <div className="flex items-center justify-between py-2 border-b border-white/10">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setScreen('dashboard')}
            className="w-9 h-9 rounded-full bg-white/5 border border-white/15 flex items-center justify-center text-purple-200 hover:bg-white/10 transition-all"
            aria-label="Back to Play"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h2 className="text-base sm:text-lg font-extrabold text-white">Game Settings</h2>
            <p className="text-xs text-purple-200/70">Audio, gameplay, matchmaking &amp; account</p>
          </div>
        </div>
      </div>

      {/* Player Account Card */}
      <div className="p-4 sm:p-5 rounded-3xl bg-gradient-to-br from-[#2B1752]/95 to-[#180B33]/95 border-2 border-purple-400/30 shadow-xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <img
                src={resolveAvatarUrl(currentUser?.avatar)}
                alt={currentUser?.name || 'Player'}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-full object-cover bg-[#2D509E] p-0.5 border-2 border-[#6EA8FF] shadow-lg"
              />
              <span
                className={`absolute bottom-0 right-0 w-3.5 h-3.5 ${
                  isGuest ? 'bg-amber-400' : 'bg-emerald-500'
                } border-2 border-[#180B33] rounded-full`}
              />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-extrabold text-white truncate">
                {currentUser?.name || 'Guest Player'}
              </h3>
              <p className="text-xs text-purple-300 truncate">@{currentUser?.handle || 'guest'}</p>
              {isGuest ? (
                <span className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-[10px] font-bold text-amber-300">
                  <ShieldAlert className="w-3 h-3" /> Guest Session
                </span>
              ) : (
                <span className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                  ● Cloud Synced Account
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          {isGuest ? (
            <button
              onClick={() => loginWithGoogle()}
              className="py-2.5 px-3 rounded-2xl bg-white hover:bg-gray-100 text-[#1F1726] font-extrabold text-xs flex items-center justify-center gap-2 shadow-md active:scale-95 transition-all"
            >
              <span>Sign in with Google</span>
            </button>
          ) : (
            <button
              onClick={() => setScreen('profile-setup')}
              className="py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#8B2CE8] to-[#C026D3] text-white font-extrabold text-xs flex items-center justify-center gap-1.5 shadow-md hover:brightness-110 active:scale-95 transition-all"
            >
              <UserCog className="w-4 h-4" />
              <span>Edit Profile</span>
            </button>
          )}
          <button
            onClick={handleShareProfile}
            className="py-2.5 px-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-purple-100 font-bold text-xs flex items-center justify-center gap-1.5 active:scale-95 transition-all"
          >
            <Share2 className="w-4 h-4" />
            <span>Share Profile</span>
          </button>
        </div>
      </div>

      {/* Gameplay & Audio Settings */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-300/80 px-1">
          Gameplay &amp; Audio
        </h3>
        <SettingToggleRow
          icon={<Volume2 className="w-5 h-5" />}
          title="Sound Effects"
          description="Click sounds, card draws, reactions & turn cues"
          enabled={gameSettings.soundEnabled}
          onToggle={() => handleToggle('soundEnabled', 'Sound Effects')}
        />
        <div className="p-3.5 sm:p-4 rounded-2xl bg-[#1A0D33]/85 border border-white/10 space-y-3">
          <div
            onClick={() => handleToggle('musicEnabled', 'Background Music')}
            className="flex items-center justify-between gap-3 cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/25 text-fuchsia-200 flex items-center justify-center shrink-0">
                <Music className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-extrabold text-white leading-tight">Background Music</h4>
                <p className="text-[11px] text-purple-200/70 truncate mt-0.5">
                  Ambient soundtrack while browsing &amp; playing
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={gameSettings.musicEnabled}
              onClick={(e) => {
                e.stopPropagation();
                handleToggle('musicEnabled', 'Background Music');
              }}
              className={`relative w-12 h-7 rounded-full transition-colors shrink-0 border ${
                gameSettings.musicEnabled
                  ? 'bg-gradient-to-r from-[#34E058] to-[#1EB83D] border-emerald-300/60'
                  : 'bg-white/10 border-white/15'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-[22px] h-[22px] rounded-full bg-white shadow-md transition-transform ${
                  gameSettings.musicEnabled ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          {gameSettings.musicEnabled && (
            <div className="flex items-center gap-3 pt-1 border-t border-white/10">
              <span className="text-[11px] font-bold text-purple-200/80 shrink-0">
                Volume ({Math.round((gameSettings.musicVolume ?? 0.5) * 100)}%)
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round((gameSettings.musicVolume ?? 0.5) * 100)}
                onChange={(e) => updateGameSettings({ musicVolume: Number(e.target.value) / 100 })}
                className="flex-1 accent-fuchsia-500 cursor-pointer"
                aria-label="Music Volume"
              />
            </div>
          )}
        </div>
        <SettingToggleRow
          icon={<Vibrate className="w-5 h-5" />}
          title="Haptic Feedback"
          description="Subtle vibration when flipping cards or reacting"
          enabled={gameSettings.hapticsEnabled}
          onToggle={() => handleToggle('hapticsEnabled', 'Haptic Feedback')}
        />
        <SettingToggleRow
          icon={<Sparkles className="w-5 h-5" />}
          title="3D Table Animations"
          description="Enable smooth card flips & floating particle effects"
          enabled={gameSettings.cardAnimations}
          onToggle={() => handleToggle('cardAnimations', '3D Table Animations')}
        />
        <SettingToggleRow
          icon={<Timer className="w-5 h-5" />}
          title="Turn Timer"
          description="Show round countdown timer during multiplayer games"
          enabled={gameSettings.showTurnTimer}
          onToggle={() => handleToggle('showTurnTimer', 'Turn Timer')}
        />
        <SettingToggleRow
          icon={<Bell className="w-5 h-5" />}
          title="Game & Table Alerts"
          description="Allow incoming room invites and match notifications"
          enabled={gameSettings.matchInvites}
          onToggle={() => handleToggle('matchInvites', 'Game & Table Alerts')}
        />
      </div>

      {/* Matchmaking Region & Languages */}
      <div className="space-y-2.5">
        <h3 className="text-xs font-extrabold uppercase tracking-wider text-purple-300/80 px-1">
          Matchmaking Region &amp; Languages
        </h3>
        <div className="p-4 rounded-2xl bg-[#1A0D33]/85 border border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-sky-500/20 border border-sky-400/25 text-sky-300 flex items-center justify-center shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-extrabold text-white">
                {currentUser?.country || 'Global Matchmaking'}
              </h4>
              <p className="text-[11px] text-purple-200/75 truncate mt-0.5">
                Languages:{' '}
                {currentUser?.languages?.length
                  ? currentUser.languages.join(', ')
                  : currentUser?.language || 'English'}
              </p>
            </div>
          </div>
          {!isGuest && (
            <button
              onClick={() => setScreen('profile-setup')}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-purple-100 shrink-0 transition-all"
            >
              Change
            </button>
          )}
        </div>
      </div>

      {/* App Installation (PWA) */}
      {canInstallPwa && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-cyan-500/15 via-purple-500/15 to-fuchsia-500/15 border border-cyan-400/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 flex items-center justify-center shrink-0">
              <Download className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h4 className="text-xs sm:text-sm font-extrabold text-white">Install RVStrangers App</h4>
              <p className="text-[11px] text-purple-200/75 truncate mt-0.5">
                Download for offline assets &amp; full-screen play
              </p>
            </div>
          </div>
          <button
            onClick={handleInstallPwa}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-b from-[#34E058] to-[#1EB83D] border border-white/30 text-white text-xs font-extrabold shadow-sm shrink-0 active:scale-95 transition-all"
          >
            Install
          </button>
        </div>
      )}

      {/* Account Actions */}
      <div className="pt-1">
        <button
          onClick={logout}
          className="w-full py-3 rounded-2xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99]"
        >
          <LogOut className="w-4 h-4" />
          <span>{isGuest ? 'Exit Guest Session' : 'Log Out'}</span>
        </button>
      </div>
    </div>
  );
};
