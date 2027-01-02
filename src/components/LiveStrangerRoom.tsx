import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Mic, MicOff, Video, Gamepad2, LogOut, Loader2, Radio, Send, Eye } from 'lucide-react';
import { VirtualJoystick } from './VirtualJoystick';
import { useGameStore } from '../store/useGameStore';
import { LiveRoomRTC, LiveRoomPeer } from '../utils/liveRoomRTC';
import { createAudioLipSync, AudioLipSyncSampler } from '../utils/audioLipSync';
import { startLiveFaceTracker, LiveFaceState } from '../utils/liveFaceTracker';

interface LiveStrangerRoomProps {
  roomId: string;
  onExit: () => void;
}

type RoomMode = 'live' | 'control';

interface ChatBubble {
  id: string;
  senderName: string;
  isSelf: boolean;
  text: string;
}

interface SeatAvatar {
  peer: LiveRoomPeer;
  isSelf: boolean;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  faceMeshes: THREE.Mesh[];
  headBone: THREE.Object3D | null;
  neckBone: THREE.Object3D | null;
  lEyeBone: THREE.Object3D | null;
  rEyeBone: THREE.Object3D | null;
  lEyeRest: THREE.Quaternion | null;
  rEyeRest: THREE.Quaternion | null;
  targetFace: LiveFaceState | null;
  smoothFace: LiveFaceState;
  lipSampler?: AudioLipSyncSampler;
  audioEl?: HTMLAudioElement;
  emoteKey?: string | null;
  emoteUntil?: number;
  nextBlinkAt: number;
  blinkUntil: number;
}

const SEAT_TRANSFORMS: Record<number, { x: number; z: number; rotY: number }> = {
  0: { x: 0, z: 1.24, rotY: Math.PI },      // Self (front side of table, facing -Z)
  2: { x: 0, z: -1.24, rotY: 0 },           // Opposite stranger (back side, facing +Z)
  1: { x: 1.24, z: 0, rotY: -Math.PI / 2 }, // Right seat
  3: { x: -1.24, z: 0, rotY: Math.PI / 2 }, // Left seat
};

const CONTROL_EMOTES = [
  { id: 'Fcl_ALL_Joy', emoji: '😂', label: 'Laugh' },
  { id: 'Fcl_ALL_Surprised', emoji: '😮', label: 'Shock' },
  { id: 'Fcl_ALL_Fun', emoji: '😊', label: 'Happy' },
  { id: 'Fcl_ALL_Angry', emoji: '😡', label: 'Angry' },
];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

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

export const LiveStrangerRoom: React.FC<LiveStrangerRoomProps> = ({ roomId, onExit }) => {
  const { currentUser: user, showToast } = useGameStore();
  const mountRef = useRef<HTMLDivElement>(null);
  const pipCanvasRef = useRef<HTMLCanvasElement>(null);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const rtcRef = useRef<LiveRoomRTC | null>(null);
  const liveStopRef = useRef<(() => void) | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const selfLipRef = useRef<AudioLipSyncSampler | null>(null);
  const lookInputRef = useRef({ yaw: 0, pitch: 0 });
  const selfFaceRef = useRef<LiveFaceState>({
    pitch: 0,
    yaw: 0,
    roll: 0,
    eyePitch: 0,
    eyeYaw: 0,
    morphs: {},
  });
  const roomModeRef = useRef<RoomMode>('live');
  const avatarsRef = useRef<Map<string, SeatAvatar>>(new Map());
  const myIdRef = useRef<string>(user?.id || `guest_${Math.random().toString(36).slice(2, 9)}`);

  const [isLoading, setIsLoading] = useState(true);
  const [roomMode, setRoomMode] = useState<RoomMode>('live');
  const [micMuted, setMicMuted] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [rtcStatus, setRtcStatus] = useState('Connecting...');
  const [peers, setPeers] = useState<LiveRoomPeer[]>([]);
  const [chatText, setChatText] = useState('');
  const [chatBubbles, setChatBubbles] = useState<ChatBubble[]>([]);

  roomModeRef.current = roomMode;

  const pushChatBubble = (senderName: string, isSelf: boolean, text: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setChatBubbles((prev) => [...prev.slice(-3), { id, senderName, isSelf, text }]);
    window.setTimeout(() => {
      setChatBubbles((prev) => prev.filter((b) => b.id !== id));
    }, 5500);
  };

  // Start or stop FaceLandmarker when roomMode changes
  useEffect(() => {
    if (roomMode === 'control') {
      liveStopRef.current?.();
      liveStopRef.current = null;
      setCamActive(false);
      rtcRef.current?.setMicMuted(true);
      selfFaceRef.current = { pitch: 0, yaw: 0, roll: 0, eyePitch: 0, eyeYaw: 0, morphs: {} };
      return;
    }

    // Live Mode: unmute mic (unless user muted) and start face tracking
    rtcRef.current?.setMicMuted(micMuted);
    let cancelled = false;
    if (liveVideoRef.current && !liveStopRef.current) {
      startLiveFaceTracker(
        liveVideoRef.current,
        (state) => {
          if (cancelled) return;
          selfFaceRef.current = state;
          rtcRef.current?.sendFaceState(state);
        },
        (err) => {
          if (!cancelled) {
            setCamActive(false);
            showToast(err);
          }
        }
      ).then((stop) => {
        if (cancelled) {
          stop();
        } else {
          liveStopRef.current = stop;
          setCamActive(true);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, [roomMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rawBase = import.meta.env.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x130824);

    // First-person POV camera at your seated character's eye level
    const camera = new THREE.PerspectiveCamera(width / height < 1 ? 64 : 54, width / height, 0.05, 80);
    camera.rotation.order = 'YXZ';
    const baseCamPos = new THREE.Vector3(0, 1.08, 1.05);
    camera.position.copy(baseCamPos);
    let dragYaw = 0;
    let dragPitch = -0.04;
    let povYaw = 0;
    let povPitch = -0.04;
    camera.rotation.set(povPitch, povYaw, 0, 'YXZ');

    const isCompact = width < 768;
    const renderer = new THREE.WebGLRenderer({ antialias: !isCompact, powerPreference: 'default' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isCompact ? 1.25 : 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0xffe6cc, 0.9));
    scene.add(new THREE.HemisphereLight(0xffeedd, 0x2a183b, 0.7));
    const dir = new THREE.DirectionalLight(0xfff1dc, 1.15);
    dir.position.set(1.5, 3, 2);
    scene.add(dir);

    // Dedicated small 3D PiP scene + renderer for Live Mode self-character preview
    const pipScene = new THREE.Scene();
    pipScene.background = new THREE.Color(0x1a0b2e);
    pipScene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const pipDir = new THREE.DirectionalLight(0xfff1dc, 1.2);
    pipDir.position.set(1, 2, 2);
    pipScene.add(pipDir);
    const pipCam = new THREE.PerspectiveCamera(32, 112 / 132, 0.05, 20);
    pipCam.position.set(0, 1.08, 0.85);
    pipCam.lookAt(0, 1.03, 0);
    let pipRenderer: THREE.WebGLRenderer | null = null;
    if (pipCanvasRef.current) {
      pipRenderer = new THREE.WebGLRenderer({
        canvas: pipCanvasRef.current,
        antialias: false,
        powerPreference: 'low-power',
      });
      pipRenderer.setPixelRatio(1);
      pipRenderer.setSize(112, 132, false);
      pipRenderer.outputColorSpace = THREE.SRGBColorSpace;
    }

    const loader = new GLTFLoader();
    let disposed = false;
    let matTopY = 0.024;
    let tableCenter = new THREE.Vector3(0, 0, -0.15);
    let sitClips: THREE.AnimationClip[] = [];
    const avatars = avatarsRef.current;
    avatars.clear();
    const pendingPeers: LiveRoomPeer[] = [];

    const myId = myIdRef.current;
    const myDress = readSavedCharacterDress();
    const myName = user?.name || 'You';

    const tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    const tmpQuat = new THREE.Quaternion();

    const applyAvatarFrame = (av: SeatAvatar, dt: number) => {
      av.mixer.update(dt);

      const liveFace = av.isSelf
        ? roomModeRef.current === 'live'
          ? selfFaceRef.current
          : null
        : av.targetFace;

      if (liveFace) {
        const s = av.smoothFace;
        s.pitch = lerp(s.pitch, liveFace.pitch, 0.3);
        s.yaw = lerp(s.yaw, liveFace.yaw, 0.3);
        s.roll = lerp(s.roll, liveFace.roll, 0.3);
        s.eyePitch = lerp(s.eyePitch, liveFace.eyePitch, 0.35);
        s.eyeYaw = lerp(s.eyeYaw, liveFace.eyeYaw, 0.35);
        for (const k of Object.keys(liveFace.morphs)) {
          s.morphs[k] = lerp(s.morphs[k] ?? 0, liveFace.morphs[k], 0.35);
        }
      }

      const lip = av.isSelf
        ? roomModeRef.current === 'live' && selfLipRef.current
          ? selfLipRef.current.sample()
          : null
        : av.lipSampler
          ? av.lipSampler.sample()
          : null;

      const now = performance.now();
      const emoteActive = av.emoteKey && av.emoteUntil && now < av.emoteUntil;

      // Automatic natural blink per character at randomized intervals (never driven by webcam/multiplayer)
      if (now >= av.nextBlinkAt) {
        av.blinkUntil = now + 150;
        const isDoubleBlink = Math.random() < 0.18;
        av.nextBlinkAt = now + (isDoubleBlink ? 240 : 2200 + Math.random() * 3800);
      }
      let blinkVal = 0;
      if (now < av.blinkUntil) {
        const t = 1 - (av.blinkUntil - now) / 150; // 0 -> 1
        blinkVal = Math.sin(t * Math.PI);
      }

      av.faceMeshes.forEach((mesh) => {
        const dict = mesh.morphTargetDictionary;
        const inf = mesh.morphTargetInfluences;
        if (!dict || !inf) return;

        // Reset all first
        Object.keys(dict).forEach((k) => {
          inf[dict[k]] = 0;
        });

        if (emoteActive && av.emoteKey && dict[av.emoteKey] !== undefined) {
          inf[dict[av.emoteKey]] = 1;
          return;
        }

        if (liveFace) {
          Object.keys(dict).forEach((k) => {
            if (
              !k.startsWith('Fcl_EYE_') &&
              (!k.startsWith('Fcl_MTH_') || k === 'Fcl_MTH_Fun' || k === 'Fcl_MTH_Sorrow')
            ) {
              inf[dict[k]] = av.smoothFace.morphs[k] ?? 0;
            }
          });
        }

        // Apply automatic eye blink
        if (dict.Fcl_EYE_Close_L !== undefined) inf[dict.Fcl_EYE_Close_L] = blinkVal;
        if (dict.Fcl_EYE_Close_R !== undefined) inf[dict.Fcl_EYE_Close_R] = blinkVal;
        if (dict.Fcl_EYE_Close !== undefined) inf[dict.Fcl_EYE_Close] = blinkVal;

        if (lip) {
          if (dict.Fcl_MTH_A !== undefined) inf[dict.Fcl_MTH_A] = lip.a;
          if (dict.Fcl_MTH_I !== undefined) inf[dict.Fcl_MTH_I] = lip.i;
          if (dict.Fcl_MTH_U !== undefined) inf[dict.Fcl_MTH_U] = lip.u;
          if (dict.Fcl_MTH_E !== undefined) inf[dict.Fcl_MTH_E] = lip.e;
          if (dict.Fcl_MTH_O !== undefined) inf[dict.Fcl_MTH_O] = lip.o;
        }
      });

      if (liveFace) {
        const s = av.smoothFace;
        if (av.headBone) {
          tmpEuler.set(s.pitch * 0.7, s.yaw * 0.7, s.roll * 0.7, 'YXZ');
          av.headBone.quaternion.multiply(tmpQuat.setFromEuler(tmpEuler));
        }
        if (av.neckBone) {
          tmpEuler.set(s.pitch * 0.3, s.yaw * 0.3, s.roll * 0.3, 'YXZ');
          av.neckBone.quaternion.multiply(tmpQuat.setFromEuler(tmpEuler));
        }
      }
      // Keep eyes fixed at natural rest pose so irises never break/clip
      if (av.lEyeBone && av.lEyeRest) av.lEyeBone.quaternion.copy(av.lEyeRest);
      if (av.rEyeBone && av.rEyeRest) av.rEyeBone.quaternion.copy(av.rEyeRest);
    };

    const spawnSeatAvatar = (peer: LiveRoomPeer, isSelf: boolean) => {
      if (disposed || avatars.has(peer.userId)) return;
      if (sitClips.length === 0) {
        pendingPeers.push(peer);
        return;
      }
      const seatIdx = isSelf ? 0 : peer.seatIndex === 0 ? 2 : peer.seatIndex;
      const tf = SEAT_TRANSFORMS[seatIdx] || SEAT_TRANSFORMS[2];

      loader.load(`${baseUrl}3D/characters/${peer.characterId || 'alex'}.glb?v=12`, (gltf) => {
        if (disposed || avatars.has(peer.userId)) return;
        const root = gltf.scene;
        const faceMeshes: THREE.Mesh[] = [];
        root.traverse((n) => {
          if ((n as THREE.Mesh).isMesh) {
            const m = n as THREE.Mesh;
            m.frustumCulled = false;
            if (m.morphTargetDictionary && m.morphTargetInfluences) {
              faceMeshes.push(m);
            }
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => {
              if (mat instanceof THREE.MeshStandardMaterial) {
                const mn = mat.name.toLowerCase();
                if (mn.includes('tops')) mat.color.set(peer.topColor || '#18181b');
                if (mn.includes('bottoms')) mat.color.set(peer.bottomColor || '#111827');
                if (mat.transparent) {
                  mat.depthWrite = false;
                  mat.alphaTest = 0.05;
                }
              }
            });
          }
        });

        if (isSelf) {
          // Self avatar lives in the PiP preview scene so it never blocks first-person POV camera
          root.position.set(0, 0, 0);
          root.rotation.y = 0;
          pipScene.add(root);
        } else {
          root.position.set(tableCenter.x + tf.x, matTopY, tableCenter.z + tf.z);
          root.rotation.y = tf.rotY;
          scene.add(root);
        }

        const mixer = new THREE.AnimationMixer(root);
        const rawClip = sitClips[0].clone();
        rawClip.tracks = rawClip.tracks.filter(
          (t) => t.name.endsWith('.quaternion') || t.name === 'J_Bip_C_Hips.position'
        );
        const action = mixer.clipAction(rawClip);
        action.setLoop(THREE.LoopRepeat, Infinity).play();
        mixer.update(0);

        const headBone = root.getObjectByName('J_Bip_C_Head') || null;
        const neckBone = root.getObjectByName('J_Bip_C_Neck') || null;
        const lEyeBone = root.getObjectByName('J_Adj_L_FaceEye') || null;
        const rEyeBone = root.getObjectByName('J_Adj_R_FaceEye') || null;

        if (isSelf) {
          root.updateMatrixWorld(true);
          if (headBone) {
            const hw = new THREE.Vector3();
            headBone.getWorldPosition(hw);
            pipCam.position.set(hw.x, hw.y + 0.05, hw.z + 0.72);
            pipCam.lookAt(hw.x, hw.y + 0.03, hw.z);
          }
        }

        avatars.set(peer.userId, {
          peer,
          isSelf,
          root,
          mixer,
          faceMeshes,
          headBone,
          neckBone,
          lEyeBone,
          rEyeBone,
          lEyeRest: lEyeBone ? lEyeBone.quaternion.clone() : null,
          rEyeRest: rEyeBone ? rEyeBone.quaternion.clone() : null,
          nextBlinkAt: performance.now() + 1200 + Math.random() * 3200,
          blinkUntil: 0,
          targetFace: null,
          smoothFace: {
            pitch: 0,
            yaw: 0,
            roll: 0,
            eyePitch: 0,
            eyeYaw: 0,
            morphs: {},
          },
        });
      });
    };

    Promise.all([
      new Promise<any>((res, rej) => loader.load(`${baseUrl}3D/rooms/default_room.glb`, res, undefined, rej)),
      new Promise<any>((res, rej) => loader.load(`${baseUrl}3D/models/chair.glb?v=1`, res, undefined, rej)),
      new Promise<any>((res, rej) =>
        loader.load(`${baseUrl}3D/animations/breathing_sitting_laughing.glb`, res, undefined, rej)
      ),
    ])
      .then(([roomGltf, chairGltf, animGltf]) => {
        if (disposed) return;
        const room = roomGltf.scene;
        scene.add(room);

        const centerMatObj = room.getObjectByName('Center_Mat') || room.getObjectByName('Floor');
        if (centerMatObj) {
          matTopY = new THREE.Box3().setFromObject(centerMatObj).max.y;
        }
        const tableObj = room.getObjectByName('SLOT_center_desk_01') || room.getObjectByName('Center_Table_Top');
        if (tableObj) {
          tableCenter = new THREE.Box3().setFromObject(tableObj).getCenter(new THREE.Vector3());
        }

        Object.values(SEAT_TRANSFORMS).forEach((tf) => {
          const ch = chairGltf.scene.clone(true);
          ch.position.set(tableCenter.x + tf.x * 1.08, matTopY, tableCenter.z + tf.z * 1.08);
          ch.rotation.y = tf.rotY;
          scene.add(ch);
        });

        // First-person POV at front seat eye height
        baseCamPos.set(tableCenter.x, matTopY + 1.06, tableCenter.z + 1.12);
        camera.position.copy(baseCamPos);

        sitClips = animGltf.animations || [];
        spawnSeatAvatar(
          {
            userId: myId,
            name: myName,
            characterId: myDress.characterId,
            topColor: myDress.topColor,
            bottomColor: myDress.bottomColor,
            seatIndex: 0,
          },
          true
        );
        while (pendingPeers.length > 0) {
          const p = pendingPeers.shift()!;
          spawnSeatAvatar(p, false);
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (!disposed) setIsLoading(false);
      });

    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      audioCtxRef.current = new AudioCtx();
      audioCtxRef.current.resume().catch(() => {});
    }
    const resumeAudioCtx = () => {
      if (audioCtxRef.current?.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
    };
    window.addEventListener('pointerdown', resumeAudioCtx, { passive: true });
    window.addEventListener('keydown', resumeAudioCtx, { passive: true });

    const rtc = new LiveRoomRTC(
      roomId,
      {
        userId: myId,
        name: myName,
        characterId: myDress.characterId,
        topColor: myDress.topColor,
        bottomColor: myDress.bottomColor,
      },
      {
        onLocalStream: (localStream) => {
          selfLipRef.current?.dispose();
          selfLipRef.current = createAudioLipSync(localStream, audioCtxRef.current || undefined);
        },
        onStatus: (s) => {
          setRtcStatus(s);
          const localStream = rtcRef.current?.getLocalStream();
          if (localStream && !selfLipRef.current) {
            selfLipRef.current = createAudioLipSync(localStream, audioCtxRef.current || undefined);
          }
        },
        onPeersChanged: (_self, nextPeers) => {
          setPeers(nextPeers);
          const activeIds = new Set(nextPeers.map((p) => p.userId));
          avatars.forEach((av, id) => {
            if (!av.isSelf && !activeIds.has(id)) {
              av.lipSampler?.dispose();
              if (av.audioEl) {
                av.audioEl.srcObject = null;
                av.audioEl.remove();
              }
              scene.remove(av.root);
              avatars.delete(id);
            }
          });
          nextPeers.forEach((p) => spawnSeatAvatar(p, false));
        },
        onPeerStream: (peerId, stream) => {
          const av = avatars.get(peerId);
          const audioEl = av?.audioEl || document.createElement('audio');
          audioEl.autoplay = true;
          (audioEl as any).playsInline = true;
          audioEl.srcObject = stream;
          audioEl.play().catch(() => {});
          if (av) {
            av.audioEl = audioEl;
            av.lipSampler?.dispose();
            av.lipSampler = createAudioLipSync(stream, audioCtxRef.current || undefined);
          }
        },
        onPeerFace: (peerId, faceState) => {
          const av = avatars.get(peerId);
          if (av) av.targetFace = faceState;
        },
        onChatMessage: (_fromUserId, senderName, text) => {
          pushChatBubble(senderName, false, text);
        },
        onEmote: (fromUserId, emoteId) => {
          const av = avatars.get(fromUserId);
          if (av) {
            av.emoteKey = emoteId;
            av.emoteUntil = performance.now() + 2600;
          }
        },
      }
    );
    rtcRef.current = rtc;
    rtc.connect();

    // Drag to look around in either mode (pointerId-safe + unified clamp bounds)
    let activePointerId: number | null = null;
    let prev = { x: 0, y: 0 };
    const onDown = (e: PointerEvent) => {
      if (activePointerId !== null) return;
      activePointerId = e.pointerId;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (activePointerId !== e.pointerId) return;
      dragYaw = Math.max(-1.25, Math.min(1.25, dragYaw - (e.clientX - prev.x) * 0.0024));
      dragPitch = Math.max(-0.55, Math.min(0.45, dragPitch - (e.clientY - prev.y) * 0.0024));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e: PointerEvent) => {
      if (activePointerId === e.pointerId) activePointerId = null;
    };
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    const minFrameMs = isCompact ? 28 : 16; // ~35fps cap on mobile to prevent thermal throttling
    let lastRenderMs = 0;
    let frameCount = 0;
    let raf = 0;
    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      const now = performance.now();
      if (now - lastRenderMs < minFrameMs) return;
      lastRenderMs = now;
      const dt = Math.min(clock.getDelta(), 0.06);

      // Look around via bottom-right LOOK joystick (slow, low-sensitivity curve) or screen drag
      const look = lookInputRef.current;
      if (look.yaw !== 0) {
        const sy = Math.sign(look.yaw) * Math.pow(Math.abs(look.yaw), 1.35);
        dragYaw = Math.max(-1.25, Math.min(1.25, dragYaw + sy * 0.72 * dt));
      }
      if (look.pitch !== 0) {
        const sp = Math.sign(look.pitch) * Math.pow(Math.abs(look.pitch), 1.35);
        dragPitch = Math.max(-0.55, Math.min(0.45, dragPitch + sp * 0.52 * dt));
      }
      povYaw = lerp(povYaw, dragYaw, 0.2);
      povPitch = lerp(povPitch, dragPitch, 0.2);
      camera.rotation.set(povPitch, povYaw, 0, 'YXZ');

      avatars.forEach((av) => applyAvatarFrame(av, dt));

      renderer.render(scene, camera);
      frameCount++;
      if (pipRenderer && roomModeRef.current === 'live' && frameCount % 2 === 0) {
        pipRenderer.render(pipScene, pipCam);
      }
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      liveStopRef.current?.();
      selfLipRef.current?.dispose();
      rtc.dispose();
      avatars.forEach((av) => {
        av.lipSampler?.dispose();
        if (av.audioEl) {
          av.audioEl.srcObject = null;
          av.audioEl.remove();
        }
      });
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        audioCtxRef.current.close().catch(() => {});
      }
      window.removeEventListener('pointerdown', resumeAudioCtx);
      window.removeEventListener('keydown', resumeAudioCtx);
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      window.removeEventListener('resize', onResize);
      if (dom.parentNode === container) container.removeChild(dom);
      pipRenderer?.dispose();
      renderer.dispose();
    };
  }, [roomId]);

  const handleToggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    if (roomMode === 'live') {
      rtcRef.current?.setMicMuted(next);
    }
  };

  const handleSendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = chatText.trim();
    if (!clean) return;
    rtcRef.current?.sendChatMessage(clean);
    pushChatBubble(user?.name || 'You', true, clean);
    setChatText('');
  };

  const handleSendEmote = (emoteId: string) => {
    rtcRef.current?.sendEmote(emoteId);
    const selfAv = avatarsRef.current.get(myIdRef.current);
    if (selfAv) {
      selfAv.emoteKey = emoteId;
      selfAv.emoteUntil = performance.now() + 2600;
    }
  };

  const stranger = peers[0];

  return (
    <div className="fixed inset-0 z-[60] bg-[#130824] overflow-hidden select-none">
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Top Bar */}
      <div className="fixed top-3 inset-x-3 z-20 flex items-center justify-between gap-2 pointer-events-none">
        <button
          onClick={onExit}
          className="px-3.5 py-2 rounded-full bg-rose-600/90 hover:bg-rose-500 text-white text-xs font-extrabold border border-white/30 shadow-lg flex items-center gap-1.5 pointer-events-auto active:scale-95 transition-all"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Leave</span>
        </button>

        <div className="px-3.5 py-1.5 rounded-full bg-[#120A22]/85 backdrop-blur-xl border border-white/20 shadow-lg flex items-center gap-2 pointer-events-auto">
          <Radio className={`w-3.5 h-3.5 ${rtcStatus === 'Live' ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`} />
          <span className="text-xs font-extrabold text-white truncate max-w-[165px]">
            {stranger ? `${stranger.name} • ${rtcStatus}` : `Waiting... (${rtcStatus})`}
          </span>
        </div>

        {/* Mode Switcher: Live Mode vs Control Mode */}
        <div className="flex items-center p-1 rounded-full bg-[#120A22]/90 border border-white/20 shadow-lg pointer-events-auto">
          <button
            onClick={() => setRoomMode('live')}
            className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold flex items-center gap-1 transition-all ${
              roomMode === 'live'
                ? 'bg-gradient-to-r from-[#FF4D6D] to-[#FF9F43] text-white shadow'
                : 'text-purple-200/75 hover:text-white'
            }`}
          >
            <Video className="w-3 h-3" />
            <span>Live</span>
          </button>
          <button
            onClick={() => setRoomMode('control')}
            className={`px-2.5 py-1 rounded-full text-[10.5px] font-extrabold flex items-center gap-1 transition-all ${
              roomMode === 'control'
                ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white shadow'
                : 'text-purple-200/75 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3 h-3" />
            <span>Control</span>
          </button>
        </div>
      </div>

      {/* Hidden webcam video for MediaPipe FaceLandmarker */}
      <video ref={liveVideoRef} muted playsInline className="hidden" />

      {/* Live Mode: 3D Self-Character PiP Preview (instead of raw webcam) */}
      <div
        className={
          roomMode === 'live'
            ? 'fixed top-16 right-3 z-20 rounded-2xl overflow-hidden border-2 border-rose-400/80 shadow-2xl bg-[#1a0b2e] pointer-events-none'
            : 'hidden'
        }
      >
        <canvas ref={pipCanvasRef} width={112} height={132} className="w-[96px] h-[112px] block" />
        <div className="absolute bottom-1 inset-x-1 text-center">
          <span className="px-1.5 py-0.5 rounded-full bg-black/55 text-[9px] font-extrabold text-white">
            {camActive ? 'You • Live' : 'You'}
          </span>
        </div>
      </div>

      {/* Ephemeral Chat Bubbles */}
      {chatBubbles.length > 0 && (
        <div className="fixed bottom-24 inset-x-4 z-20 flex flex-col items-center gap-1.5 pointer-events-none">
          {chatBubbles.map((b) => (
            <div
              key={b.id}
              className={`max-w-xs px-3.5 py-2 rounded-2xl text-xs font-semibold shadow-xl backdrop-blur-md border ${
                b.isSelf
                  ? 'bg-indigo-600/85 border-indigo-300/40 text-white self-end'
                  : 'bg-[#120A22]/90 border-white/20 text-purple-50 self-start'
              }`}
            >
              <span className="font-extrabold text-cyan-300 mr-1.5">{b.senderName}:</span>
              <span>{b.text}</span>
            </div>
          ))}
        </div>
      )}

      {/* Bottom Controls: Live Mode vs Control Mode + shared bottom-right LOOK controller */}
      {roomMode === 'live' ? (
        <div className="fixed bottom-6 left-4 sm:left-1/2 sm:-translate-x-1/2 z-20 flex items-center gap-3">
          <button
            onClick={handleToggleMic}
            className={`px-5 py-2.5 rounded-full text-xs font-extrabold border shadow-xl flex items-center gap-2 transition-all active:scale-95 ${
              micMuted
                ? 'bg-rose-600/90 text-white border-rose-300/50'
                : 'bg-emerald-500/90 text-white border-emerald-200/50'
            }`}
          >
            {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            <span>{micMuted ? 'Mic Muted' : 'Mic Live'}</span>
          </button>
        </div>
      ) : (
        <div className="fixed bottom-4 left-3 right-36 sm:right-40 max-w-md z-20 flex flex-col gap-2">
          <div className="flex items-center flex-wrap gap-1.5">
            {CONTROL_EMOTES.map((em) => (
              <button
                key={em.id}
                onClick={() => handleSendEmote(em.id)}
                className="px-2.5 py-1 rounded-full bg-[#1D1234]/90 hover:bg-[#2A1A4A] text-white text-[11px] font-bold border border-white/20 shadow-lg flex items-center gap-1 active:scale-95 transition-all"
              >
                <span>{em.emoji}</span>
                <span>{em.label}</span>
              </button>
            ))}
          </div>

          <form onSubmit={handleSendChat} className="flex items-center gap-2">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="Type a message (no mic)..."
              maxLength={300}
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-full bg-[#120A22]/90 border border-white/25 text-white placeholder-purple-200/50 text-xs font-semibold focus:outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              className="w-10 h-10 shrink-0 rounded-full bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white flex items-center justify-center shadow-lg active:scale-95 transition-all"
              title="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      )}

      {/* Bottom-Right LOOK Controller (both Live & Control modes) */}
      <div className="fixed bottom-4 right-3 sm:right-5 z-20 pointer-events-auto">
        <VirtualJoystick
          label="LOOK"
          icon={<Eye className="w-4 h-4 text-white" />}
          accentClass="from-[#9D50FF] to-[#EC4899]"
          onChange={(nx, ny) => {
            lookInputRef.current.yaw = -nx;
            lookInputRef.current.pitch = ny;
          }}
        />
      </div>

      {isLoading && (
        <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2.5 bg-[#130824]/95">
          <Loader2 className="w-7 h-7 text-accent-light animate-spin" />
          <span className="text-xs font-bold text-purple-200">Joining Live Table...</span>
        </div>
      )}
    </div>
  );
};
