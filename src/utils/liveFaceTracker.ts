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
          const smile = Math.max(bs.mouthSmileLeft || 0, bs.mouthSmileRight || 0);
          const jawOpen = bs.jawOpen || 0;
          const browUp = bs.browInnerUp || 0;
          const browDown = Math.max(bs.browDownLeft || 0, bs.browDownRight || 0);
          const frown = Math.max(bs.mouthFrownLeft || 0, bs.mouthFrownRight || 0);
          const blink = ((bs.eyeBlinkLeft || 0) + (bs.eyeBlinkRight || 0)) * 0.5;

          const targets: Record<string, number> = {
            Fcl_ALL_Joy: clamp(smile * 1.15, 0, 1),
            Fcl_ALL_Surprised: clamp(Math.max(jawOpen * 0.85, browUp * 0.85), 0, 1),
            Fcl_ALL_Fun: clamp(jawOpen * 0.65 + smile * 0.35, 0, 1),
            Fcl_ALL_Angry: clamp(browDown * 1.15, 0, 1),
            Fcl_ALL_Sorrow: clamp(frown * 1.25, 0, 1),
            Fcl_EYE_Close: clamp(blink * 1.35, 0, 1),
          };
          for (const key of Object.keys(smooth.morphs)) {
            smooth.morphs[key] = lerp(smooth.morphs[key], targets[key] ?? 0, 0.42);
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
