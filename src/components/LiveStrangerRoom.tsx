import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { Mic, MicOff, Video, VideoOff, LogOut, Loader2, Radio } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { LiveRoomRTC, LiveRoomPeer } from '../utils/liveRoomRTC';
import { createAudioLipSync, AudioLipSyncSampler } from '../utils/audioLipSync';
import { startLiveFaceTracker, LiveFaceState } from '../utils/liveFaceTracker';

interface LiveStrangerRoomProps {
  roomId: string;
  onExit: () => void;
}

interface SeatAvatar {
  peer: LiveRoomPeer;
  root: THREE.Group;
  mixer: THREE.AnimationMixer;
  faceMeshes: THREE.Mesh[];
  targetFace: LiveFaceState | null;
  smoothFace: LiveFaceState;
  lipSampler?: AudioLipSyncSampler;
  audioEl?: HTMLAudioElement;
}

const SEAT_TRANSFORMS: Record<number, { x: number; z: number; rotY: number }> = {
  0: { x: 0, z: 1.24, rotY: Math.PI },      // Self (front side of table, facing -Z)
  2: { x: 0, z: -1.24, rotY: 0 },           // Opposite stranger (back side, facing +Z)
  1: { x: 1.24, z: 0, rotY: -Math.PI / 2 }, // Right seat
  3: { x: -1.24, z: 0, rotY: Math.PI / 2 }, // Left seat
};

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
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const rtcRef = useRef<LiveRoomRTC | null>(null);
  const liveStopRef = useRef<(() => void) | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [micMuted, setMicMuted] = useState(false);
  const [camOn, setCamOn] = useState(false);
  const [camLoading, setCamLoading] = useState(false);
  const [rtcStatus, setRtcStatus] = useState('Connecting...');
  const [peers, setPeers] = useState<LiveRoomPeer[]>([]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rawBase = import.meta.env.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x130824);

    const camera = new THREE.PerspectiveCamera(width / height < 1 ? 62 : 52, width / height, 0.05, 80);
    camera.rotation.order = 'YXZ';
    // Sit at front seat eye height looking across the table at the stranger
    const baseCamPos = new THREE.Vector3(0, 1.18, 0.95);
    camera.position.copy(baseCamPos);
    let camYaw = 0;
    let camPitch = -0.04;
    camera.rotation.set(camPitch, camYaw, 0, 'YXZ');

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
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

    const loader = new GLTFLoader();
    let disposed = false;
    let matTopY = 0.024;
    let tableCenter = new THREE.Vector3(0, 0, -0.15);
    let sitClips: THREE.AnimationClip[] = [];
    const avatars = new Map<string, SeatAvatar>();
    const pendingPeers: LiveRoomPeer[] = [];

    const myId = user?.id || `guest_${Math.random().toString(36).slice(2, 9)}`;
    const myDress = readSavedCharacterDress();
    const myName = user?.name || 'You';

    const spawnSeatAvatar = (peer: LiveRoomPeer, isSelf: boolean) => {
      if (disposed || avatars.has(peer.userId)) return;
      if (sitClips.length === 0) {
        pendingPeers.push(peer);
        return;
      }
      // Always place self at seat 0 (near camera) and remote peer at seat 2 (opposite side)
      const seatIdx = isSelf ? 0 : peer.seatIndex === 0 ? 2 : peer.seatIndex;
      const tf = SEAT_TRANSFORMS[seatIdx] || SEAT_TRANSFORMS[2];

      loader.load(`${baseUrl}3D/characters/${peer.characterId || 'alex'}.glb?v=10`, (gltf) => {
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

        root.position.set(tableCenter.x + tf.x, matTopY, tableCenter.z + tf.z);
        root.rotation.y = tf.rotY;
        scene.add(root);

        const mixer = new THREE.AnimationMixer(root);
        const rawClip = sitClips[0].clone();
        rawClip.tracks = rawClip.tracks.filter(
          (t) => t.name.endsWith('.quaternion') || t.name === 'J_Bip_C_Hips.position'
        );
        const action = mixer.clipAction(rawClip);
        action.setLoop(THREE.LoopRepeat, Infinity).play();
        mixer.update(0);

        avatars.set(peer.userId, {
          peer,
          root,
          mixer,
          faceMeshes,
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

    // Load room, chairs, and sitting animation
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

        // Place 4 chairs around table
        Object.values(SEAT_TRANSFORMS).forEach((tf) => {
          const ch = chairGltf.scene.clone(true);
          ch.position.set(tableCenter.x + tf.x * 1.08, matTopY, tableCenter.z + tf.z * 1.08);
          ch.rotation.y = tf.rotY;
          scene.add(ch);
        });

        baseCamPos.set(tableCenter.x, matTopY + 1.12, tableCenter.z + 1.05);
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

    // Connect LiveRoomRTC (audio + face DataChannel)
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (AudioCtx) {
      audioCtxRef.current = new AudioCtx();
      audioCtxRef.current.resume().catch(() => {});
    }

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
        onStatus: (s) => setRtcStatus(s),
        onPeersChanged: (_self, nextPeers) => {
          setPeers(nextPeers);
          const activeIds = new Set(nextPeers.map((p) => p.userId));
          avatars.forEach((av, id) => {
            if (id !== myId && !activeIds.has(id)) {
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
          // Play remote audio via hidden <audio> element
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
      }
    );
    rtcRef.current = rtc;
    rtc.connect();

    // Pointer look drag
    let dragging = false;
    let prev = { x: 0, y: 0 };
    const onDown = (e: PointerEvent) => {
      dragging = true;
      prev = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      camYaw = Math.max(-0.85, Math.min(0.85, camYaw - (e.clientX - prev.x) * 0.004));
      camPitch = Math.max(-0.45, Math.min(0.35, camPitch - (e.clientY - prev.y) * 0.004));
      camera.rotation.set(camPitch, camYaw, 0, 'YXZ');
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = () => {
      dragging = false;
    };
    const dom = renderer.domElement;
    dom.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let raf = 0;
    const animate = () => {
      if (disposed) return;
      raf = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);

      avatars.forEach((av) => {
        av.mixer.update(dt);

        // Smooth remote face state if present
        if (av.targetFace) {
          const t = av.targetFace;
          const s = av.smoothFace;
          s.pitch = lerp(s.pitch, t.pitch, 0.25);
          s.yaw = lerp(s.yaw, t.yaw, 0.25);
          s.roll = lerp(s.roll, t.roll, 0.25);
          s.eyePitch = lerp(s.eyePitch, t.eyePitch, 0.3);
          s.eyeYaw = lerp(s.eyeYaw, t.eyeYaw, 0.3);
          for (const k of Object.keys(t.morphs)) {
            s.morphs[k] = lerp(s.morphs[k] ?? 0, t.morphs[k], 0.3);
          }
        }

        // Local audio lip-sync weights
        const lip = av.lipSampler ? av.lipSampler.sample() : null;

        // Apply face morphs + lip-sync
        av.faceMeshes.forEach((mesh) => {
          const dict = mesh.morphTargetDictionary;
          const inf = mesh.morphTargetInfluences;
          if (!dict || !inf) return;
          if (av.targetFace) {
            Object.keys(dict).forEach((k) => {
              if (!k.startsWith('Fcl_MTH_') || k === 'Fcl_MTH_Fun' || k === 'Fcl_MTH_Sorrow') {
                inf[dict[k]] = av.smoothFace.morphs[k] ?? 0;
              }
            });
          }
          if (lip) {
            if (dict.Fcl_MTH_A !== undefined) inf[dict.Fcl_MTH_A] = lip.a;
            if (dict.Fcl_MTH_I !== undefined) inf[dict.Fcl_MTH_I] = lip.i;
            if (dict.Fcl_MTH_U !== undefined) inf[dict.Fcl_MTH_U] = lip.u;
            if (dict.Fcl_MTH_E !== undefined) inf[dict.Fcl_MTH_E] = lip.e;
            if (dict.Fcl_MTH_O !== undefined) inf[dict.Fcl_MTH_O] = lip.o;
          }
        });

        // Apply head/neck/eye bones if face data active
        if (av.targetFace) {
          const s = av.smoothFace;
          const headBone = av.root.getObjectByName('J_Bip_C_Head');
          if (headBone) {
            headBone.quaternion.multiply(
              new THREE.Quaternion().setFromEuler(new THREE.Euler(s.pitch * 0.7, s.yaw * 0.7, s.roll * 0.7, 'YXZ'))
            );
          }
          const neckBone = av.root.getObjectByName('J_Bip_C_Neck');
          if (neckBone) {
            neckBone.quaternion.multiply(
              new THREE.Quaternion().setFromEuler(new THREE.Euler(s.pitch * 0.3, s.yaw * 0.3, s.roll * 0.3, 'YXZ'))
            );
          }
          const qEye = new THREE.Quaternion().setFromEuler(new THREE.Euler(s.eyePitch, s.eyeYaw, 0, 'YXZ'));
          const lEye = av.root.getObjectByName('J_Adj_L_FaceEye');
          if (lEye) lEye.quaternion.copy(qEye);
          const rEye = av.root.getObjectByName('J_Adj_R_FaceEye');
          if (rEye) rEye.quaternion.copy(qEye);
        }
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      liveStopRef.current?.();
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
      dom.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
      if (dom.parentNode === container) container.removeChild(dom);
      renderer.dispose();
    };
  }, [roomId]);

  const handleToggleMic = () => {
    const next = !micMuted;
    setMicMuted(next);
    rtcRef.current?.setMicMuted(next);
  };

  const handleToggleCam = async () => {
    if (camOn) {
      liveStopRef.current?.();
      liveStopRef.current = null;
      setCamOn(false);
      return;
    }
    if (camLoading || !liveVideoRef.current) return;
    setCamLoading(true);
    let hadErr = false;
    const stop = await startLiveFaceTracker(
      liveVideoRef.current,
      (state) => {
        rtcRef.current?.sendFaceState(state);
      },
      (err) => {
        hadErr = true;
        setCamLoading(false);
        setCamOn(false);
        showToast(err);
      }
    );
    liveStopRef.current = stop;
    setCamLoading(false);
    if (!hadErr) setCamOn(true);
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
          <span className="text-xs font-extrabold text-white">
            {stranger ? `${stranger.name} • ${rtcStatus}` : `Waiting for stranger... (${rtcStatus})`}
          </span>
        </div>

        <div className="w-16" />
      </div>

      {/* Live Camera PiP */}
      <video
        ref={liveVideoRef}
        muted
        playsInline
        className={
          camOn
            ? 'fixed top-16 right-3 z-20 w-20 h-16 rounded-2xl object-cover -scale-x-100 border-2 border-rose-400/80 shadow-xl pointer-events-none'
            : 'hidden'
        }
      />

      {/* Bottom Live Talk Controls */}
      <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3">
        <button
          onClick={handleToggleMic}
          className={`px-4 py-2.5 rounded-full text-xs font-extrabold border shadow-xl flex items-center gap-2 transition-all active:scale-95 ${
            micMuted
              ? 'bg-rose-600/90 text-white border-rose-300/50'
              : 'bg-emerald-500/90 text-white border-emerald-200/50'
          }`}
        >
          {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          <span>{micMuted ? 'Mic Muted' : 'Mic Live'}</span>
        </button>

        <button
          onClick={handleToggleCam}
          disabled={camLoading}
          className={`px-4 py-2.5 rounded-full text-xs font-extrabold border shadow-xl flex items-center gap-2 transition-all active:scale-95 ${
            camOn
              ? 'bg-gradient-to-r from-[#FF4D6D] to-[#FF9F43] text-white border-white/60'
              : 'bg-[#1D1234]/90 text-purple-100 border-white/25 hover:bg-[#2A1A4A]'
          }`}
        >
          {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
          <span>{camLoading ? 'Starting...' : camOn ? 'Face Live (On)' : 'Face Cam Off'}</span>
        </button>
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
