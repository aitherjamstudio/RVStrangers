export interface LiveFaceState {
  pitch: number;
  yaw: number;
  roll: number;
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
      video: { facingMode: 'user', width: { ideal: 320 }, height: { ideal: 240 } },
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
      morphs: {
        Fcl_ALL_Joy: 0,
        Fcl_ALL_Surprised: 0,
        Fcl_ALL_Fun: 0,
        Fcl_ALL_Angry: 0,
        Fcl_ALL_Sorrow: 0,
        Fcl_EYE_Close: 0,
      },
    };

    let lastDetectMs = 0;
    const tick = () => {
      if (stopped) return;
      rafId = requestAnimationFrame(tick);

      const now = performance.now();
      if (now - lastDetectMs < 48 || videoEl.readyState < 2) return;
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

          smooth.pitch = lerp(smooth.pitch, clamp(rawPitch, -0.5, 0.5), 0.35);
          smooth.yaw = lerp(smooth.yaw, clamp(-rawYaw, -0.65, 0.65), 0.35);
          smooth.roll = lerp(smooth.roll, clamp(-rawRoll, -0.45, 0.45), 0.35);
        }

        const cats = res?.faceBlendshapes?.[0]?.categories;
        if (Array.isArray(cats)) {
          const bs: Record<string, number> = {};
          for (const c of cats) {
            bs[c.categoryName] = c.score;
          }
          const smile = ((bs.mouthSmileLeft || 0) + (bs.mouthSmileRight || 0)) * 0.5;
          const jawOpen = bs.jawOpen || 0;
          const browUp = bs.browInnerUp || 0;
          const browDown = ((bs.browDownLeft || 0) + (bs.browDownRight || 0)) * 0.5;
          const frown = ((bs.mouthFrownLeft || 0) + (bs.mouthFrownRight || 0)) * 0.5;
          const blink = ((bs.eyeBlinkLeft || 0) + (bs.eyeBlinkRight || 0)) * 0.5;

          // Calibrated scores with resting deadzones (especially for phone angles / glasses)
          const rawSurprised = Math.max(deadzone(jawOpen, 0.22, 0.65), deadzone(browUp, 0.35, 0.75) * 0.8);
          const rawSmile = deadzone(smile, 0.24, 0.65);
          const rawJoy = smile > 0.52 && jawOpen > 0.18 ? deadzone(smile, 0.52, 0.82) : 0;
          const rawAngry = deadzone(browDown, 0.28, 0.68);
          const rawSorrow = deadzone(frown, 0.28, 0.68);
          const rawBlink = deadzone(blink, 0.34, 0.72);

          // Pick dominant whole-face VRoid expression so Joy doesn't close eyes during Surprised/Fun
          const candidates: [string, number][] = [
            ['Fcl_ALL_Surprised', rawSurprised],
            ['Fcl_ALL_Fun', rawSmile * (1 - rawSurprised * 0.5)],
            ['Fcl_ALL_Joy', rawJoy],
            ['Fcl_ALL_Angry', rawAngry],
            ['Fcl_ALL_Sorrow', rawSorrow],
          ];
          candidates.sort((a, b) => b[1] - a[1]);
          const [topKey, topVal] = candidates[0];

          const targets: Record<string, number> = {
            Fcl_ALL_Joy: 0,
            Fcl_ALL_Surprised: 0,
            Fcl_ALL_Fun: 0,
            Fcl_ALL_Angry: 0,
            Fcl_ALL_Sorrow: 0,
            Fcl_EYE_Close: rawBlink,
          };
          if (topVal > 0.05) {
            targets[topKey] = topVal;
          }
          for (const key of Object.keys(smooth.morphs)) {
            smooth.morphs[key] = lerp(smooth.morphs[key], targets[key] ?? 0, 0.45);
          }
        }

        onUpdate({
          pitch: smooth.pitch,
          yaw: smooth.yaw,
          roll: smooth.roll,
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
