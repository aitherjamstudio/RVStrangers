export interface LiveFaceState {
  pitch: number;
  yaw: number;
  roll: number;
  eyePitch: number;
  eyeYaw: number;
  morphs: Record<string, number>;
}

const WASM_BASE = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const deadzone = (v: number, low: number, high: number) =>
  clamp((v - low) / Math.max(0.01, high - low), 0, 1);

/**
 * Starts webcam + MediaPipe FaceLandmarker tracking and streams smoothed head rotation
 * and VRoid-compatible facial morph weights at ~20fps. Returns a cleanup stop() function.
 */
export async function startLiveFaceTracker(
  videoEl: HTMLVideoElement,
  onUpdate: (state: LiveFaceState) => void,
  onError: (msg: string) => void
): Promise<() => void> {
  let stopped = false;
  let stream: MediaStream | null = null;
  let landmarker: any = null;
  let rafId = 0;

  const stop = () => {
    stopped = true;
    if (rafId) cancelAnimationFrame(rafId);
    if (stream) {
      stream.getTracks().forEach((t) => t.stop());
      stream = null;
    }
    if (videoEl.srcObject) {
      videoEl.srcObject = null;
    }
    if (landmarker && typeof landmarker.close === 'function') {
      try {
        landmarker.close();
      } catch {
        // ignore close errors
      }
      landmarker = null;
    }
  };

  try {
    if (!navigator.mediaDevices?.getUserMedia) {
      onError('Camera is not supported in this browser.');
      return stop;
    }

    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 320 },
        height: { ideal: 240 },
        frameRate: { ideal: 15, max: 20 },
      },
      audio: false,
    });
    if (stopped) {
      stop();
      return stop;
    }

    videoEl.srcObject = stream;
    videoEl.muted = true;
    videoEl.playsInline = true;
    await videoEl.play();

    const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision');
    if (stopped) {
      stop();
      return stop;
    }

    const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
    const createWithDelegate = async (delegate: 'GPU' | 'CPU') =>
      FaceLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate },
        runningMode: 'VIDEO',
        outputFaceBlendshapes: true,
        outputFacialTransformationMatrixes: true,
        numFaces: 1,
      });

    try {
      landmarker = await createWithDelegate('GPU');
    } catch {
      landmarker = await createWithDelegate('CPU');
    }

    if (stopped) {
      stop();
      return stop;
    }

    const smooth: LiveFaceState = {
      pitch: 0,
      yaw: 0,
      roll: 0,
      eyePitch: 0,
      eyeYaw: 0,
      morphs: {
        Fcl_EYE_Close_L: 0,
        Fcl_EYE_Close_R: 0,
        Fcl_EYE_Surprised: 0,
        Fcl_BRW_Surprised: 0,
        Fcl_BRW_Angry: 0,
        Fcl_BRW_Sorrow: 0,
        Fcl_MTH_A: 0,
        Fcl_MTH_I: 0,
        Fcl_MTH_U: 0,
        Fcl_MTH_E: 0,
        Fcl_MTH_O: 0,
        Fcl_MTH_Fun: 0,
        Fcl_MTH_Sorrow: 0,
      },
    };

    // Per-session auto-baseline calibration (adapts to user's phone angle, glasses, resting face)
    let calibFrames = 0;
    const base = {
      pitch: 0,
      yaw: 0,
      roll: 0,
      blinkL: 0.18,
      blinkR: 0.18,
      browUp: 0.08,
      browDown: 0.08,
      jawOpen: 0.02,
    };

    let lastDetectMs = 0;
    const tick = () => {
      if (stopped) return;
      rafId = requestAnimationFrame(tick);

      const now = performance.now();
      if (now - lastDetectMs < 66 || videoEl.readyState < 2) return;
      lastDetectMs = now;

      try {
        const res = landmarker.detectForVideo(videoEl, now);
        const matData = res?.facialTransformationMatrixes?.[0]?.data;
        if (matData && matData.length >= 16) {
          // Column-major 4x4 rotation matrix -> extract Euler XYZ
          const m00 = matData[0], m10 = matData[1], m20 = matData[2];
          const m21 = matData[6], m22 = matData[10];
          const sy = Math.sqrt(m00 * m00 + m10 * m10);
          const rawPitch = sy > 1e-5 ? Math.atan2(m21, m22) : 0;
          const rawYaw = Math.atan2(-m20, sy);
          const rawRoll = sy > 1e-5 ? Math.atan2(m10, m00) : 0;

          if (calibFrames < 10) {
            const w = 1 / (calibFrames + 1);
            base.pitch = lerp(base.pitch, clamp(rawPitch, -0.35, 0.35), w);
            base.yaw = lerp(base.yaw, clamp(-rawYaw, -0.25, 0.25), w);
            base.roll = lerp(base.roll, clamp(-rawRoll, -0.2, 0.2), w);
          }

          smooth.pitch = lerp(smooth.pitch, clamp(rawPitch - base.pitch, -0.5, 0.5), 0.38);
          smooth.yaw = lerp(smooth.yaw, clamp(-rawYaw - base.yaw, -0.65, 0.65), 0.38);
          smooth.roll = lerp(smooth.roll, clamp(-rawRoll - base.roll, -0.45, 0.45), 0.38);
        }

        const cats = res?.faceBlendshapes?.[0]?.categories;
        if (Array.isArray(cats)) {
          const bs: Record<string, number> = {};
          for (const c of cats) {
            bs[c.categoryName] = c.score;
          }
          const smile = ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) * 0.5;
          const jawOpen = bs.jawOpen || 0;
          const mouthFunnel = bs.mouthFunnel || 0;
          const mouthPucker = bs.mouthPucker || 0;
          const mouthStretch = ((bs.mouthStretchLeft || 0) + (bs.mouthStretchRight || 0)) * 0.5;
          const browUp = bs.browInnerUp || 0;
          const browDown = ((bs.browDownLeft || 0) + (bs.browDownRight || 0)) * 0.5;
          const frown = ((bs.mouthFrownLeft || 0) + (bs.mouthFrownRight || 0)) * 0.5;
          const blinkL = bs.eyeBlinkLeft || 0;
          const blinkR = bs.eyeBlinkRight || 0;
          const eyeWide = ((bs.eyeWideLeft || 0) + (bs.eyeWideRight || 0)) * 0.5;

          // Eye gaze (mirror-aligned: looking left/right in mirror moves avatar iris same direction)
          const lookUp = ((bs.eyeLookUpLeft || 0) + (bs.eyeLookUpRight || 0)) * 0.5;
          const lookDown = ((bs.eyeLookDownLeft || 0) + (bs.eyeLookDownRight || 0)) * 0.5;
          const lookRight = ((bs.eyeLookOutLeft || 0) + (bs.eyeLookInRight || 0)) * 0.5;
          const lookLeft = ((bs.eyeLookInLeft || 0) + (bs.eyeLookOutRight || 0)) * 0.5;
          smooth.eyePitch = lerp(smooth.eyePitch, clamp((lookDown - lookUp) * 0.16, -0.09, 0.09), 0.38);
          smooth.eyeYaw = lerp(smooth.eyeYaw, clamp((lookLeft - lookRight) * 0.18, -0.12, 0.12), 0.38);

          // Auto-calibrate resting eye/brow/jaw baselines (use low-percentile tracking so blinks don't pollute baseline)
          if (calibFrames < 12) {
            base.blinkL = Math.min(base.blinkL, blinkL);
            base.blinkR = Math.min(base.blinkR, blinkR);
            base.browUp = Math.min(base.browUp, browUp);
            base.browDown = Math.min(base.browDown, browDown);
            base.jawOpen = Math.min(base.jawOpen, jawOpen);
            calibFrames++;
          } else {
            // Very slow drift toward open-eye minimum in case lighting/posture shifts
            if (blinkL < base.blinkL + 0.08) base.blinkL = lerp(base.blinkL, blinkL, 0.02);
            if (blinkR < base.blinkR + 0.08) base.blinkR = lerp(base.blinkR, blinkR, 0.02);
          }

          // Calibrated blinks (mirror-matched: user's L -> avatar's R, user's R -> avatar's L)
          let closeL = deadzone(blinkR - base.blinkR, 0.16, 0.48);
          let closeR = deadzone(blinkL - base.blinkL, 0.16, 0.48);
          // Sync normal symmetrical blinks while keeping deliberate winks independent
          if (Math.abs(closeL - closeR) < 0.18 && closeL > 0.2 && closeR > 0.2) {
            const avg = Math.max(closeL, closeR);
            closeL = avg;
            closeR = avg;
          }

          // Independent Eyes, Brows, and Mouth visemes
          const openA = deadzone(jawOpen - base.jawOpen, 0.05, 0.34);
          const shapeO = deadzone(mouthFunnel, 0.14, 0.50) * clamp(0.4 + openA, 0, 1);
          const shapeU = deadzone(mouthPucker, 0.22, 0.60) * (1 - openA * 0.6);
          const shapeE = deadzone(mouthStretch, 0.16, 0.50) * clamp(0.35 + openA, 0, 1);
          const smileMth = deadzone(smile, 0.20, 0.60);
          const shapeI = smileMth * (1 - openA * 0.7) * 0.45;

          const targets: Record<string, number> = {
            Fcl_EYE_Close_L: closeL,
            Fcl_EYE_Close_R: closeR,
            Fcl_EYE_Surprised: deadzone(eyeWide, 0.20, 0.58) * (1 - Math.max(closeL, closeR)),
            Fcl_BRW_Surprised: deadzone(browUp - base.browUp, 0.16, 0.54),
            Fcl_BRW_Angry: deadzone(browDown - base.browDown, 0.18, 0.56),
            Fcl_BRW_Sorrow: deadzone(frown, 0.30, 0.70) * 0.6,
            Fcl_MTH_A: clamp(openA * (1 - shapeO * 0.55) * (1 - shapeE * 0.4), 0, 1),
            Fcl_MTH_O: clamp(shapeO, 0, 1),
            Fcl_MTH_U: clamp(shapeU, 0, 1),
            Fcl_MTH_E: clamp(shapeE, 0, 1),
            Fcl_MTH_I: clamp(shapeI, 0, 1),
            Fcl_MTH_Fun: clamp(smileMth * (1 - openA * 0.5), 0, 1),
            Fcl_MTH_Sorrow: deadzone(frown, 0.26, 0.66) * (1 - openA * 0.6),
          };
          for (const key of Object.keys(smooth.morphs)) {
            const isEye = key.startsWith('Fcl_EYE_Close');
            const isMouth = key.startsWith('Fcl_MTH_');
            const speed = isEye ? 0.80 : isMouth ? 0.70 : 0.52;
            smooth.morphs[key] = lerp(smooth.morphs[key], targets[key] ?? 0, speed);
          }
        }

        onUpdate({
          pitch: smooth.pitch,
          yaw: smooth.yaw,
          roll: smooth.roll,
          eyePitch: smooth.eyePitch,
          eyeYaw: smooth.eyeYaw,
          morphs: { ...smooth.morphs },
        });
      } catch {
        // ignore transient video frame errors
      }
    };

    rafId = requestAnimationFrame(tick);
    return stop;
  } catch (err: any) {
    stop();
    const msg =
      err?.name === 'NotAllowedError'
        ? 'Camera permission denied. Allow camera access for Live Mode.'
        : 'Could not start Live Mode camera.';
    onError(msg);
    return stop;
  }
}
