import { useGameStore } from '../store/useGameStore';

let audioCtx: AudioContext | null = null;
let clickBuffer: AudioBuffer | null = null;
let loadingClickBuffer = false;
let fallbackAudio: HTMLAudioElement | null = null;
let listenerAttached = false;

function getClickUrl(): string {
  const rawBase = import.meta.env.BASE_URL || './';
  const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  return `${baseUrl}sound/click.wav`;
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
      gain.gain.value = 0.65;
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
      fallbackAudio.volume = 0.65;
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
