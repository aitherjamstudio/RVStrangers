export interface LipSyncWeights {
  a: number;
  i: number;
  u: number;
  e: number;
  o: number;
  level: number;
}

export interface AudioLipSyncSampler {
  sample: () => LipSyncWeights;
  dispose: () => void;
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Analyzes an incoming WebRTC MediaStream locally via Web Audio AnalyserNode
 * to drive VRoid Fcl_MTH_A/I/U/E/O morph targets with zero extra network data.
 */
export function createAudioLipSync(stream: MediaStream, sharedCtx?: AudioContext): AudioLipSyncSampler {
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const ownsCtx = !sharedCtx;
  const ctx: AudioContext | null = sharedCtx || (AudioCtx ? new AudioCtx() : null);

  if (!ctx || stream.getAudioTracks().length === 0) {
    return {
      sample: () => ({ a: 0, i: 0, u: 0, e: 0, o: 0, level: 0 }),
      dispose: () => {},
    };
  }

  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }

  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 256;
  analyser.smoothingTimeConstant = 0.45;
  source.connect(analyser);

  const freq = new Uint8Array(analyser.frequencyBinCount);
  const smooth: LipSyncWeights = { a: 0, i: 0, u: 0, e: 0, o: 0, level: 0 };

  const bandEnergy = (startBin: number, endBin: number) => {
    let sum = 0;
    const hi = Math.min(freq.length - 1, endBin);
    for (let k = startBin; k <= hi; k++) sum += freq[k];
    return sum / (Math.max(1, hi - startBin + 1) * 255);
  };

  return {
    sample: () => {
      analyser.getByteFrequencyData(freq);
      // Speech bands (assuming ~48kHz sample rate, bin ~187Hz):
      // Low (200-750Hz -> bins 1..4), Mid (750-1900Hz -> bins 5..10), High (1900-4000Hz -> bins 11..21)
      const low = bandEnergy(1, 4);
      const mid = bandEnergy(5, 10);
      const high = bandEnergy(11, 21);
      const rawLevel = clamp((low * 0.45 + mid * 0.40 + high * 0.15 - 0.05) * 2.8, 0, 1);

      let ta = 0, ti = 0, tu = 0, te = 0, to = 0;
      if (rawLevel > 0.04) {
        const total = low + mid + high + 1e-4;
        const rLow = low / total;
        const rMid = mid / total;
        const rHigh = high / total;

        ta = clamp(rawLevel * (0.45 + rMid * 0.8), 0, 1);
        to = clamp(rawLevel * rLow * 1.45, 0, 0.9);
        tu = clamp(rawLevel * rLow * 0.75 * (1 - rHigh), 0, 0.7);
        ti = clamp(rawLevel * rHigh * 1.35, 0, 0.85);
        te = clamp(rawLevel * (rMid * 0.65 + rHigh * 0.45), 0, 0.85);
      }

      smooth.a = lerp(smooth.a, ta, 0.55);
      smooth.i = lerp(smooth.i, ti, 0.55);
      smooth.u = lerp(smooth.u, tu, 0.55);
      smooth.e = lerp(smooth.e, te, 0.55);
      smooth.o = lerp(smooth.o, to, 0.55);
      smooth.level = lerp(smooth.level, rawLevel, 0.5);
      return { ...smooth };
    },
    dispose: () => {
      try {
        source.disconnect();
        analyser.disconnect();
        if (ownsCtx && ctx.state !== 'closed') {
          ctx.close().catch(() => {});
        }
      } catch {}
    },
  };
}
