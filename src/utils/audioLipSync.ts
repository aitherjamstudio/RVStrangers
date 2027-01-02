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
 * Analyzes a WebRTC MediaStream locally via Web Audio AnalyserNode
 * with adaptive background-noise gating to drive VRoid Fcl_MTH_A/I/U/E/O morphs.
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
  analyser.fftSize = 512;
  analyser.smoothingTimeConstant = 0.35;
  source.connect(analyser);

  const freq = new Uint8Array(analyser.frequencyBinCount);
  const smooth: LipSyncWeights = { a: 0, i: 0, u: 0, e: 0, o: 0, level: 0 };
  let noiseFloor = 0.08;

  const bandEnergy = (startBin: number, endBin: number) => {
    let sum = 0;
    const hi = Math.min(freq.length - 1, endBin);
    for (let k = startBin; k <= hi; k++) sum += freq[k];
    return sum / (Math.max(1, hi - startBin + 1) * 255);
  };

  return {
    sample: () => {
      if (ctx.state === 'suspended') {
        return { a: 0, i: 0, u: 0, e: 0, o: 0, level: 0 };
      }

      analyser.getByteFrequencyData(freq);
      // At 48kHz & fftSize 512 (~93.75Hz/bin), skip sub-250Hz room/fan rumble (bins 0..2):
      // Low voice (280-750Hz -> 3..8), Mid formants (840-1970Hz -> 9..21), High sibilance (2060-3750Hz -> 22..40)
      const low = bandEnergy(3, 8);
      const mid = bandEnergy(9, 21);
      const high = bandEnergy(22, 40);
      const speechEnergy = low * 0.42 + mid * 0.45 + high * 0.13;

      // Adaptive noise floor: tracks steady fan/ambient hum down fast and up slowly
      if (speechEnergy < noiseFloor) {
        noiseFloor = lerp(noiseFloor, speechEnergy, 0.18);
      } else if (speechEnergy < noiseFloor + 0.055) {
        noiseFloor = lerp(noiseFloor, speechEnergy, 0.015);
      }

      const gate = Math.max(0.09, noiseFloor + 0.06);
      const rawLevel = clamp((speechEnergy - gate) * 3.6, 0, 1);

      let ta = 0, ti = 0, tu = 0, te = 0, to = 0;
      if (rawLevel > 0.06) {
        const total = low + mid + high + 1e-4;
        const rLow = low / total;
        const rMid = mid / total;
        const rHigh = high / total;

        // Drive 1-2 dominant visemes instead of muddying all 5 morphs at once
        if (rLow > rMid * 1.15 && rLow > rHigh * 1.2) {
          to = clamp(rawLevel * 0.9, 0, 0.9);
          tu = clamp(rawLevel * 0.35, 0, 0.45);
        } else if (rHigh > rMid * 0.95) {
          te = clamp(rawLevel * 0.75, 0, 0.8);
          ti = clamp(rawLevel * 0.45, 0, 0.55);
        } else {
          ta = clamp(rawLevel * 0.95, 0, 0.95);
          to = clamp(rawLevel * 0.25, 0, 0.35);
        }
      }

      const attack = rawLevel > smooth.level ? 0.65 : 0.35;
      smooth.a = lerp(smooth.a, ta, attack);
      smooth.i = lerp(smooth.i, ti, attack);
      smooth.u = lerp(smooth.u, tu, attack);
      smooth.e = lerp(smooth.e, te, attack);
      smooth.o = lerp(smooth.o, to, attack);
      smooth.level = lerp(smooth.level, rawLevel, 0.45);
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
