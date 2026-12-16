import { useGameStore } from '../store/useGameStore';

let audioCtx: AudioContext | null = null;
let clickBuffer: AudioBuffer | null = null;
let loadingClickBuffer = false;
let fallbackAudio: HTMLAudioElement | null = null;
let listenerAttached = false;

let bgMusicAudio: HTMLAudioElement | null = null;
let musicInitialized = false;
let musicUnlockAttached = false;

function getBaseUrl(): string {
  const rawBase = import.meta.env.BASE_URL || './';
  return rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
}

function getClickUrl(): string {
  return `${getBaseUrl()}sound/click%20sound%20default.mp3`;
}

function getBgMusicUrl(): string {
  return `${getBaseUrl()}sound/game%20sound.mp3`;
}

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

async function preloadClickBuffer(): Promise<void> {
  if (clickBuffer || loadingClickBuffer) return;
  loadingClickBuffer = true;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const res = await fetch(getClickUrl());
    if (!res.ok) return;
    const arr = await res.arrayBuffer();
    clickBuffer = await ctx.decodeAudioData(arr);
  } catch {
    // Fallback handled by HTMLAudioElement
  } finally {
    loadingClickBuffer = false;
  }
}

export function playClickSound(): void {
  const { gameSettings } = useGameStore.getState();
  if (!gameSettings.soundEnabled) return;

  const ctx = ensureAudioContext();
  if (ctx && clickBuffer) {
    try {
      const source = ctx.createBufferSource();
      source.buffer = clickBuffer;
      const gain = ctx.createGain();
      gain.gain.value = 0.35;
      source.connect(gain);
      gain.connect(ctx.destination);
      source.start(0);
      return;
    } catch {}
  }

  // Fallback for first click before buffer finishes decoding
  try {
    if (!fallbackAudio) {
      fallbackAudio = new Audio(getClickUrl());
      fallbackAudio.volume = 0.35;
    }
    fallbackAudio.currentTime = 0;
    fallbackAudio.play().catch(() => {});
  } catch {}

  if (!clickBuffer) {
    preloadClickBuffer();
  }
}

const INTERACTIVE_SELECTOR =
  'button, a, [role="button"], [role="switch"], input, select, textarea, .cursor-pointer';

export function initGlobalClickSound(): () => void {
  if (typeof window === 'undefined' || listenerAttached) return () => {};
  listenerAttached = true;

  preloadClickBuffer();

  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const interactive = target.closest(INTERACTIVE_SELECTOR);
    if (!interactive) return;
    if ((interactive as HTMLButtonElement).disabled) return;
    playClickSound();
  };

  document.addEventListener('pointerdown', onPointerDown, { passive: true, capture: true });

  return () => {
    document.removeEventListener('pointerdown', onPointerDown, true);
    listenerAttached = false;
  };
}

function syncBgMusicState(): void {
  if (!bgMusicAudio) return;
  const { gameSettings } = useGameStore.getState();
  const vol = Math.max(0, Math.min(1, gameSettings.musicVolume ?? 0.1));
  bgMusicAudio.volume = vol;

  if (!gameSettings.musicEnabled || document.hidden) {
    bgMusicAudio.pause();
    return;
  }

  if (bgMusicAudio.paused) {
    bgMusicAudio.play().catch(() => {
      // Will start on first user gesture if browser blocks autoplay
    });
  }
}

export function initBackgroundMusic(): () => void {
  if (typeof window === 'undefined' || musicInitialized) return () => {};
  musicInitialized = true;

  bgMusicAudio = new Audio(getBgMusicUrl());
  bgMusicAudio.loop = true;
  bgMusicAudio.preload = 'auto';

  const onFirstGesture = () => {
    syncBgMusicState();
    if (bgMusicAudio && !bgMusicAudio.paused) {
      document.removeEventListener('pointerdown', onFirstGesture, true);
      document.removeEventListener('keydown', onFirstGesture, true);
      musicUnlockAttached = false;
    }
  };

  if (!musicUnlockAttached) {
    musicUnlockAttached = true;
    document.addEventListener('pointerdown', onFirstGesture, { passive: true, capture: true });
    document.addEventListener('keydown', onFirstGesture, { passive: true, capture: true });
  }

  const onVisibilityChange = () => {
    syncBgMusicState();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const unsubscribe = useGameStore.subscribe((state, prevState) => {
    if (
      state.gameSettings.musicEnabled !== prevState.gameSettings.musicEnabled ||
      state.gameSettings.musicVolume !== prevState.gameSettings.musicVolume
    ) {
      syncBgMusicState();
    }
  });

  syncBgMusicState();

  return () => {
    unsubscribe();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (musicUnlockAttached) {
      document.removeEventListener('pointerdown', onFirstGesture, true);
      document.removeEventListener('keydown', onFirstGesture, true);
      musicUnlockAttached = false;
    }
    if (bgMusicAudio) {
      bgMusicAudio.pause();
      bgMusicAudio.src = '';
      bgMusicAudio = null;
    }
    musicInitialized = false;
  };
}
