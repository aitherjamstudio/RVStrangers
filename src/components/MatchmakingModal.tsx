import React, { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../store/useGameStore';
import { API_BASE_URL } from '../services/api';
import { ArrowLeft, Globe, Users, Radio, Loader2, Sparkles } from 'lucide-react';
import { LiveStrangerRoom } from './LiveStrangerRoom';

type OnlineMode = 'strangers' | 'friends';

function readSavedCharacterDress() {
  try {
    const raw = localStorage.getItem('rvstrangers_character_dress');
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        characterId: parsed.characterId || 'alex',
        topColor: parsed.topColor || '#18181b',
        bottomColor: parsed.bottomColor || '#111827',
      };
    }
  } catch {}
  return { characterId: 'alex', topColor: '#18181b', bottomColor: '#111827' };
}

export const MatchmakingModal: React.FC = () => {
  const { setScreen, currentUser: user, showToast } = useGameStore();
  const [mode, setMode] = useState<OnlineMode>('strangers');
  const [preferredGender, setPreferredGender] = useState<'any' | 'male' | 'female'>('any');
  const [searching, setSearching] = useState(false);
  const [queueCount, setQueueCount] = useState<number | null>(null);
  const [matchedRoomId, setMatchedRoomId] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const stopSearch = () => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }
    setSearching(false);
    setQueueCount(null);
  };

  useEffect(() => {
    return () => {
      stopSearch();
    };
  }, []);

  const handleStartStrangersSearch = () => {
    if (searching) {
      stopSearch();
      return;
    }

    const dress = readSavedCharacterDress();
    const myId = user?.id || `guest_${Math.random().toString(36).slice(2, 9)}`;
    const langs = Array.isArray(user?.languages) && user.languages.length > 0 ? user.languages.join(',') : 'en';
    const wsBase = API_BASE_URL.replace(/^http/, 'ws');
    const qs = new URLSearchParams({
      userId: myId,
      name: user?.name || 'Stranger',
      characterId: dress.characterId,
      topColor: dress.topColor,
      bottomColor: dress.bottomColor,
      languages: langs,
      gender: (user?.gender || 'any').toLowerCase(),
      preferredGender,
    });

    setSearching(true);
    const ws = new WebSocket(`${wsBase}/api/matchmaking/strangers/ws?${qs.toString()}`);
    wsRef.current = ws;

    ws.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'queue_status') {
          setQueueCount(typeof msg.count === 'number' ? msg.count : 1);
        } else if (msg.type === 'matched' && msg.roomId) {
          stopSearch();
          setMatchedRoomId(msg.roomId);
        }
      } catch {}
    };

    ws.onerror = () => {
      stopSearch();
      showToast('Could not connect to matchmaking server.');
    };

    ws.onclose = () => {
      if (wsRef.current === ws) {
        wsRef.current = null;
        setSearching(false);
      }
    };
  };

  if (matchedRoomId) {
    return (
      <LiveStrangerRoom
        roomId={matchedRoomId}
        onExit={() => {
          setMatchedRoomId(null);
        }}
      />
    );
  }

  return (
    <div className="w-full max-w-md sm:max-w-xl mx-auto space-y-4 pb-28 pt-2">
      <div className="flex items-center justify-between py-2 border-b border-accent/20">
        <button
          onClick={() => {
            stopSearch();
            setScreen('dashboard');
          }}
          className="w-9 h-9 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-purple-200 hover:bg-white/10"
          aria-label="Back to play"
        >
          <ArrowLeft className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
        <h2 className="text-sm sm:text-base font-bold text-white tracking-wide">Online Matchmaking</h2>
        <div className="w-9" />
      </div>

      {/* Mode Switcher: Strangers vs Friends */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-[#1A0930]/85 border border-white/15">
        <button
          onClick={() => {
            stopSearch();
            setMode('strangers');
          }}
          className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
            mode === 'strangers'
              ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white shadow-lg'
              : 'text-purple-200/80 hover:bg-white/5'
          }`}
        >
          <Globe className="w-4 h-4" />
          <span>Strangers</span>
        </button>
        <button
          onClick={() => {
            stopSearch();
            setMode('friends');
          }}
          className={`py-2.5 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition-all ${
            mode === 'friends'
              ? 'bg-gradient-to-r from-[#FF9F43] to-[#FF3E8D] text-white shadow-lg'
              : 'text-purple-200/80 hover:bg-white/5'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Friends</span>
        </button>
      </div>

      {mode === 'strangers' ? (
        <section className="p-5 sm:p-6 rounded-3xl bg-[#230C39]/85 border border-accent/35 space-y-5 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-400/35 flex items-center justify-center text-cyan-300 shrink-0">
              {searching ? <Loader2 className="w-6 h-6 animate-spin" /> : <Radio className="w-6 h-6" />}
            </div>
            <div>
              <h3 className="text-base font-extrabold text-white">
                {searching ? 'Finding a Stranger...' : 'Live Table with Strangers'}
              </h3>
              <p className="text-xs text-purple-200/75">
                {searching
                  ? `In queue (${queueCount ?? 1} online) — matching by language & preference`
                  : 'Sit at a 3D table with real-time voice, face expressions & lip-sync.'}
              </p>
            </div>
          </div>

          {/* Matchmaking Filters */}
          <div className="space-y-3 pt-1">
            <div>
              <label className="text-[10.5px] font-bold uppercase tracking-wider text-purple-200/75">
                Preferred Match
              </label>
              <div className="grid grid-cols-3 gap-2 mt-1.5">
                {(['any', 'male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    disabled={searching}
                    onClick={() => setPreferredGender(g)}
                    className={`py-2 rounded-xl text-xs font-bold border capitalize transition-all ${
                      preferredGender === g
                        ? 'bg-cyan-500/25 border-cyan-400 text-cyan-100'
                        : 'bg-white/5 border-white/10 text-purple-200/75 hover:bg-white/10'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/5 border border-white/10 text-xs">
              <span className="text-purple-200/75 font-semibold">Your Languages</span>
              <span className="text-white font-bold">
                {Array.isArray(user?.languages) && user.languages.length > 0
                  ? user.languages.join(', ').toUpperCase()
                  : 'EN'}
              </span>
            </div>
          </div>

          <button
            onClick={handleStartStrangersSearch}
            className={`w-full py-3 rounded-2xl text-sm font-black tracking-wide border shadow-xl flex items-center justify-center gap-2 transition-all active:scale-95 ${
              searching
                ? 'bg-rose-600/90 hover:bg-rose-500 text-white border-rose-300/40'
                : 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] hover:brightness-110 text-white border-white/40'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>{searching ? 'Cancel Search' : 'Find Stranger'}</span>
          </button>
        </section>
      ) : (
        <section className="p-6 sm:p-8 rounded-3xl bg-[#230C39]/80 border border-accent/35 text-center space-y-4 shadow-2xl">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300">
            <Users className="w-7 h-7" />
          </div>
          <h3 className="text-base font-extrabold text-white">Friends Matchmaking</h3>
          <p className="text-xs sm:text-sm text-purple-200/80 leading-relaxed">
            Private friend rooms and room-code invites will be connected here next. Use <strong>Strangers</strong> to test live real-time voice &amp; face tables right now!
          </p>
        </section>
      )}
    </div>
  );
};
