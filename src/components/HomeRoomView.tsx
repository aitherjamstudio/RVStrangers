import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  Loader2,
  Sun,
  Sparkles,
  Flame,
  RotateCcw,
  Plus,
  LogOut,
  Shirt,
  Layers,
  Eye,
  Footprints,
  Camera,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';

type LightPresetId = 'cozy' | 'daylight' | 'neon';
type SlotCategory = 'all' | 'multi' | 'seating' | 'tables' | 'decor' | 'lighting' | 'walls';
type MultiItemType = 'books' | 'lamp' | 'vase' | 'plant' | 'mug';

const MULTI_ITEMS: { id: MultiItemType; label: string; emoji: string }[] = [
  { id: 'lamp', label: 'Table Lamp', emoji: '💡' },
  { id: 'books', label: 'Books Stack', emoji: '📚' },
  { id: 'vase', label: 'Ceramic Vase', emoji: '🏺' },
  { id: 'plant', label: 'Mini Plant', emoji: '🪴' },
  { id: 'mug', label: 'Coffee Mug', emoji: '☕' },
];

interface LightPreset {
  id: LightPresetId;
  ambientColor: number;
  ambientIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  sunColor: number;
  sunIntensity: number;
  ceilingColor: number;
  ceilingIntensity: number;
  accentColor: number;
  accentIntensity: number;
  emissiveColor: number;
  emissiveIntensity: number;
  exposure: number;
  bgColor: number;
}

const LIGHT_PRESETS: Record<LightPresetId, LightPreset> = {
  cozy: {
    id: 'cozy',
    ambientColor: 0xffe8d6,
    ambientIntensity: 0.78,
    hemiSky: 0xfff1e0,
    hemiGround: 0x3b234a,
    hemiIntensity: 1.15,
    sunColor: 0xffd2a6,
    sunIntensity: 1.85,
    ceilingColor: 0xffdfb8,
    ceilingIntensity: 2.2,
    accentColor: 0xd946ef,
    accentIntensity: 0.65,
    emissiveColor: 0xffe4b5,
    emissiveIntensity: 1.6,
    exposure: 1.15,
    bgColor: 0x160926,
  },
  daylight: {
    id: 'daylight',
    ambientColor: 0xf4f7ff,
    ambientIntensity: 0.95,
    hemiSky: 0xe6f2ff,
    hemiGround: 0x6b5b73,
    hemiIntensity: 1.35,
    sunColor: 0xfffaf0,
    sunIntensity: 2.4,
    ceilingColor: 0xffffff,
    ceilingIntensity: 1.4,
    accentColor: 0x60a5fa,
    accentIntensity: 0.4,
    emissiveColor: 0xffffff,
    emissiveIntensity: 1.1,
    exposure: 1.18,
    bgColor: 0x1f293d,
  },
  neon: {
    id: 'neon',
    ambientColor: 0x7c3aed,
    ambientIntensity: 0.68,
    hemiSky: 0xa855f7,
    hemiGround: 0x1e0b36,
    hemiIntensity: 1.0,
    sunColor: 0x38bdf8,
    sunIntensity: 1.4,
    ceilingColor: 0xf472b6,
    ceilingIntensity: 2.0,
    accentColor: 0x22d3ee,
    accentIntensity: 1.8,
    emissiveColor: 0xf472b6,
    emissiveIntensity: 2.0,
    exposure: 1.2,
    bgColor: 0x0d031c,
  },
};

interface SlotMeta {
  name: string;
  label: string;
  category: Exclude<SlotCategory, 'all'>;
  emoji: string;
  defaultItemName: string;
  worldPos: THREE.Vector3;
  worldQuat: THREE.Quaternion;
}

interface ProjectedSlot {
  name: string;
  label: string;
  x: number;
  y: number;
  visible: boolean;
}

interface CharacterDressState {
  outfit: string;
  topColor: string;
  bottomColor: string;
  headwear: string;
  accessory: string;
}

const DEFAULT_DRESS: CharacterDressState = {
  outfit: 'Cozy Lounge',
  topColor: '#9D50FF',
  bottomColor: '#1E293B',
  headwear: 'None',
  accessory: 'Round Glasses',
};

interface VirtualJoystickProps {
  label: string;
  icon?: React.ReactNode;
  accentClass?: string;
  onChange: (nx: number, ny: number) => void;
}

const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  label,
  icon,
  accentClass = 'from-[#9D50FF] to-[#38E1FF]',
  onChange,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const pointerIdRef = useRef<number | null>(null);
  const maxRadius = 34;

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    // nx: -1 left .. +1 right, ny: +1 up .. -1 down
    onChange(dx / maxRadius, -dy / maxRadius);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setActive(false);
    setKnobOffset({ x: 0, y: 0 });
    onChange(0, 0);
  };

  return (
    <div
      ref={baseRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        setActive(true);
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        resetStick();
      }}
      onPointerCancel={resetStick}
      className={`w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-[#140B24]/65 border-2 ${
        active ? 'border-[#38E1FF]/80 bg-[#1A0E30]/80' : 'border-white/20'
      } backdrop-blur-md shadow-2xl relative flex items-center justify-center touch-none select-none transition-colors`}
    >
      {/* Subtle inner guide ring */}
      <div className="w-16 h-16 rounded-full border border-white/10 pointer-events-none" />

      {/* Draggable Thumb Knob */}
      <div
        style={{
          transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
        }}
        className={`absolute w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-gradient-to-br ${accentClass} border-2 border-white/75 shadow-[0_4px_18px_rgba(56,225,255,0.45)] flex flex-col items-center justify-center pointer-events-none ${
          active ? 'scale-105' : 'transition-transform duration-150'
        }`}
      >
        {icon}
        <span className="text-[8px] sm:text-[9px] font-black text-white tracking-wider leading-none mt-0.5">
          {label}
        </span>
      </div>
    </div>
  );
};

function classifySlot(slotName: string): {
  label: string;
  category: Exclude<SlotCategory, 'all'>;
  emoji: string;
  defaultItemName: string;
} {
  const n = slotName.toLowerCase();
  if (n.includes('multi_table')) return { label: 'Table Top', category: 'multi', emoji: '💡', defaultItemName: 'Table Multi-Slot' };
  if (n.includes('multi_cupboard')) return { label: `Cupboard ${slotName.slice(-2)}`, category: 'multi', emoji: '📚', defaultItemName: 'Cupboard Multi-Slot' };
  if (n.includes('multi_shelf')) return { label: `Shelf ${slotName.slice(-2)}`, category: 'multi', emoji: '🏺', defaultItemName: 'Shelf Multi-Slot' };
  if (n.includes('sofa')) return { label: 'Sofa', category: 'seating', emoji: '🛋️', defaultItemName: 'Modern Linen Sofa' };
  if (n.includes('chair')) return { label: `Chair ${slotName.slice(-2)}`, category: 'seating', emoji: '🪑', defaultItemName: 'Accent Lounge Chair' };
  if (n.includes('desk')) return { label: 'Card Table (2P)', category: 'tables', emoji: '🪵', defaultItemName: '2P / 4P / 8P Table' };
  if (n.includes('side_table')) return { label: `Side Table ${slotName.slice(-2)}`, category: 'tables', emoji: '☕', defaultItemName: 'Oak Side Table' };
  if (n.includes('cupboard')) return { label: 'Cupboard', category: 'tables', emoji: '🗄️', defaultItemName: 'Oak Storage Console' };
  if (n.includes('plant')) return { label: `Plant ${slotName.slice(-2)}`, category: 'decor', emoji: '🪴', defaultItemName: 'Fiddle Leaf Fig' };
  if (n.includes('lamp')) return { label: `Floor Lamp ${slotName.slice(-2)}`, category: 'lighting', emoji: '💡', defaultItemName: 'Warm Arc Lamp' };
  if (n.includes('ceiling_light')) return { label: 'Pendant Light', category: 'lighting', emoji: '✨', defaultItemName: 'Sculptural Ring Light' };
  if (n.includes('wall_art')) return { label: `Wall Art ${slotName.slice(-2)}`, category: 'walls', emoji: '🖼️', defaultItemName: 'Abstract Canvas' };
  return { label: slotName.replace(/^SLOT_/, ''), category: 'decor', emoji: '📦', defaultItemName: 'Room Decor' };
}

function createPlaceholderMesh(slotName: string, multiItem?: MultiItemType): THREE.Group {
  const group = new THREE.Group();
  const n = slotName.toLowerCase();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb6895b, roughness: 0.45 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd5, roughness: 0.85 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x26262b, roughness: 0.4, metalness: 0.5 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x4b7f47, roughness: 0.7 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc79f56, roughness: 0.3, metalness: 0.8 });

  if (n.includes('multi_')) {
    const kind = multiItem || 'lamp';
    if (kind === 'lamp') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 14), brassMat);
      base.position.y = 0.015;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 10), brassMat);
      stem.position.y = 0.13;
      const shadeMat = new THREE.MeshStandardMaterial({
        color: 0xfff0d6,
        emissive: 0xffd296,
        emissiveIntensity: 1.5,
        roughness: 0.5,
      });
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.14, 16), shadeMat);
      shade.position.y = 0.27;
      group.add(base, stem, shade);
    } else if (kind === 'books') {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.17), new THREE.MeshStandardMaterial({ color: 0x6d4c41, roughness: 0.7 }));
      b1.position.y = 0.02;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.035, 0.15), new THREE.MeshStandardMaterial({ color: 0x3e5c76, roughness: 0.7 }));
      b2.position.set(0.01, 0.058, 0);
      b2.rotation.y = 0.18;
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.14), fabricMat);
      b3.position.set(-0.01, 0.09, 0.01);
      b3.rotation.y = -0.14;
      group.add(b1, b2, b3);
    } else if (kind === 'vase') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.22, 14), fabricMat);
      body.position.y = 0.11;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.07, 14), fabricMat);
      neck.position.y = 0.24;
      group.add(body, neck);
    } else if (kind === 'plant') {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.13, 12), fabricMat);
      pot.position.y = 0.065;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), leafMat);
      crown.position.y = 0.19;
      group.add(pot, crown);
    } else if (kind === 'mug') {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.10, 12), fabricMat);
      cup.position.y = 0.05;
      const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.005, 12), darkMat);
      coffee.position.y = 0.098;
      group.add(cup, coffee);
    }
    return group;
  }

  if (n.includes('sofa')) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 0.82), fabricMat);
    base.position.y = 0.22;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.18), fabricMat);
    back.position.set(0, 0.56, -0.32);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.82), fabricMat);
    armL.position.set(-0.87, 0.32, 0);
    const armR = armL.clone();
    armR.position.x = 0.87;
    group.add(base, back, armL, armR);
  } else if (n.includes('chair')) {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), fabricMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.08), fabricMat);
    back.position.set(0, 0.68, -0.23);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.42, 8), woodMat);
    leg.position.y = 0.21;
    group.add(seat, back, leg);
  } else if (n.includes('plant')) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 12), fabricMat);
    pot.position.y = 0.18;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 8), woodMat);
    stem.position.y = 0.62;
    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), leafMat);
    crown1.position.y = 0.96;
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), leafMat);
    crown2.position.set(0.12, 0.78, 0.08);
    group.add(pot, stem, crown1, crown2);
  } else if (n.includes('lamp')) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 12), darkMat);
    base.position.y = 0.02;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.45, 8), darkMat);
    pole.position.y = 0.74;
    const shadeMat = new THREE.MeshStandardMaterial({
      color: 0xfff0d6,
      emissive: 0xffd296,
      emissiveIntensity: 1.4,
      roughness: 0.5,
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.24, 12), shadeMat);
    shade.position.y = 1.48;
    group.add(base, pole, shade);
  } else if (n.includes('wall_art')) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.04), woodMat);
    const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.05), fabricMat);
    group.add(frame, canvas);
  } else if (n.includes('side_table') || n.includes('cupboard')) {
    const w = n.includes('cupboard') ? 1.1 : 0.48;
    const h = n.includes('cupboard') ? 0.78 : 0.52;
    const d = n.includes('cupboard') ? 0.42 : 0.48;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), woodMat);
    body.position.y = h / 2;
    group.add(body);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), woodMat);
    box.position.y = 0.175;
    group.add(box);
  }

  return group;
}

export const HomeRoomView: React.FC = () => {
  const { setScreen, showToast } = useGameStore();
  const mountRef = useRef<HTMLDivElement>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [preset, setPreset] = useState<LightPresetId>('cozy');
  const [showSlotsDrawer, setShowSlotsDrawer] = useState(true);
  const [showSlotRings, setShowSlotRings] = useState(true);
  const [activeCategory, setActiveCategory] = useState<SlotCategory>('all');
  const [slotsMeta, setSlotsMeta] = useState<SlotMeta[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [placedSlots, setPlacedSlots] = useState<Record<string, boolean>>({});
  const [multiItemBySlot, setMultiItemBySlot] = useState<Record<string, MultiItemType>>({});
  const [projectedSlots, setProjectedSlots] = useState<ProjectedSlot[]>([]);
  const [viewIndex, setViewIndex] = useState(0);

  // Character dress customization state
  const [showDressModal, setShowDressModal] = useState(false);
  const [dress, setDress] = useState<CharacterDressState>(() => {
    try {
      const saved = localStorage.getItem('rvstrangers_character_dress');
      return saved ? { ...DEFAULT_DRESS, ...JSON.parse(saved) } : DEFAULT_DRESS;
    } catch {
      return DEFAULT_DRESS;
    }
  });

  // Continuous hold input state for smooth movement & looking
  const inputStateRef = useRef({
    moveForward: 0, // +1 forward, -1 backward
    moveStrafe: 0,  // +1 right, -1 left
    lookYaw: 0,     // +1 left, -1 right
    lookPitch: 0,   // +1 up, -1 down
  });

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    ambient: THREE.AmbientLight;
    hemi: THREE.HemisphereLight;
    sun: THREE.DirectionalLight;
    ceilingLight: THREE.PointLight;
    accentLight: THREE.PointLight;
    downlightMaterials: THREE.MeshStandardMaterial[];
    slotMarkersGroup: THREE.Group;
    slotMeshes: THREE.Mesh[];
    placedGroup: THREE.Group;
    roomBounds: { center: THREE.Vector3; size: THREE.Vector3; min: THREE.Vector3; max: THREE.Vector3 } | null;
    camState: { yaw: number; pitch: number; targetYaw: number; targetPitch: number };
    defaultCamPos: THREE.Vector3;
    defaultYaw: number;
    defaultPitch: number;
  } | null>(null);

  const slotsMetaRef = useRef<SlotMeta[]>([]);
  slotsMetaRef.current = slotsMeta;
  const activeCategoryRef = useRef<SlotCategory>('all');
  activeCategoryRef.current = activeCategory;

  const filteredSlots = useMemo(
    () =>
      activeCategory === 'all'
        ? slotsMeta
        : slotsMeta.filter((s) => s.category === activeCategory),
    [slotsMeta, activeCategory]
  );

  const occupiedCount = useMemo(
    () => Object.values(placedSlots).filter(Boolean).length,
    [placedSlots]
  );

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rawBase = import.meta.env.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    const roomUrl = `${baseUrl}3D/rooms/default_room.glb`;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const isPortrait = width / height < 1;

    const initial = LIGHT_PRESETS.cozy;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initial.bgColor);

    const camera = new THREE.PerspectiveCamera(
      isPortrait ? 68 : 56,
      width / height,
      0.05,
      80
    );
    camera.rotation.order = 'YXZ';
    camera.position.set(0, 1.48, 2.8);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = initial.exposure;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(initial.ambientColor, initial.ambientIntensity);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(
      initial.hemiSky,
      initial.hemiGround,
      initial.hemiIntensity
    );
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(initial.sunColor, initial.sunIntensity);
    sun.position.set(3, 6, 4);
    scene.add(sun);

    const ceilingLight = new THREE.PointLight(
      initial.ceilingColor,
      initial.ceilingIntensity,
      16,
      1.4
    );
    ceilingLight.position.set(0, 2.5, 0);
    scene.add(ceilingLight);

    const accentLight = new THREE.PointLight(
      initial.accentColor,
      initial.accentIntensity,
      12,
      1.6
    );
    accentLight.position.set(-1.5, 1.4, -1.2);
    scene.add(accentLight);

    const downlightMaterials: THREE.MeshStandardMaterial[] = [];
    const slotMarkersGroup = new THREE.Group();
    scene.add(slotMarkersGroup);
    const placedGroup = new THREE.Group();
    scene.add(placedGroup);
    const slotMeshes: THREE.Mesh[] = [];

    const camState = { yaw: 0, pitch: -0.04, targetYaw: 0, targetPitch: -0.04 };
    const defaultCamPos = new THREE.Vector3(0, 1.48, 2.95);
    const defaultYaw = 0;
    const defaultPitch = -0.04;

    sceneRefs.current = {
      scene,
      renderer,
      camera,
      ambient,
      hemi,
      sun,
      ceilingLight,
      accentLight,
      downlightMaterials,
      slotMarkersGroup,
      slotMeshes,
      placedGroup,
      roomBounds: null,
      camState,
      defaultCamPos,
      defaultYaw,
      defaultPitch,
    };

    const loader = new GLTFLoader();
    let isDisposed = false;

    const ringGeo = new THREE.RingGeometry(0.18, 0.25, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xa855f7,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });

    loader.load(
      roomUrl,
      (gltf) => {
        if (isDisposed) return;
        const room = gltf.scene;
        scene.add(room);

        const box = new THREE.Box3().setFromObject(room);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxSpan = Math.max(size.x, size.z, 1);

        if (sceneRefs.current) {
          sceneRefs.current.roomBounds = {
            center: center.clone(),
            size: size.clone(),
            min: box.min.clone(),
            max: box.max.clone(),
          };
        }

        ceilingLight.position.set(center.x, box.max.y - size.y * 0.14, center.z);
        ceilingLight.distance = maxSpan * 2.5;

        accentLight.position.set(
          center.x - size.x * 0.25,
          box.min.y + size.y * 0.48,
          center.z - size.z * 0.25
        );
        accentLight.distance = maxSpan * 2.0;

        sun.position.set(center.x + size.x * 0.6, box.max.y + 3, center.z - size.z * 0.6);

        const collectedSlots: SlotMeta[] = [];
        room.traverse((child) => {
          if (child.name.startsWith('SLOT_')) {
            const worldPos = new THREE.Vector3();
            const worldQuat = new THREE.Quaternion();
            child.getWorldPosition(worldPos);
            child.getWorldQuaternion(worldQuat);

            const info = classifySlot(child.name);
            collectedSlots.push({
              name: child.name,
              label: info.label,
              category: info.category,
              emoji: info.emoji,
              defaultItemName: info.defaultItemName,
              worldPos: worldPos.clone(),
              worldQuat: worldQuat.clone(),
            });

            const marker = new THREE.Mesh(ringGeo, ringMat.clone());
            marker.position.copy(worldPos);
            marker.position.y += 0.03;
            if (!child.name.includes('wall_art')) {
              marker.rotation.x = -Math.PI / 2;
            } else {
              marker.quaternion.copy(worldQuat);
            }
            marker.userData.slotName = child.name;
            slotMarkersGroup.add(marker);
            slotMeshes.push(marker);
          }

          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const nameLower = mesh.name.toLowerCase();
            const isLightFixture =
              nameLower.includes('downlight') ||
              nameLower.includes('coveled') ||
              nameLower.includes('pendant_ring');

            if (isLightFixture && mesh.material) {
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              mats.forEach((m) => {
                if (m instanceof THREE.MeshStandardMaterial) {
                  m.emissive = new THREE.Color(initial.emissiveColor);
                  m.emissiveIntensity = initial.emissiveIntensity;
                  m.needsUpdate = true;
                  downlightMaterials.push(m);
                }
              });
            }
          }
        });

        setSlotsMeta(collectedSlots);

        defaultCamPos.set(center.x, box.min.y + 1.48, box.max.z - size.z * 0.14);
        camera.position.copy(defaultCamPos);
        camState.yaw = defaultYaw;
        camState.pitch = defaultPitch;
        camState.targetYaw = defaultYaw;
        camState.targetPitch = defaultPitch;
        camera.rotation.set(camState.pitch, camState.yaw, 0, 'YXZ');

        setIsLoading(false);
      },
      undefined,
      (err) => {
        if (isDisposed) return;
        console.error('Failed to load default_room.glb:', err);
        setLoadError('Could not load 3D room.');
        setIsLoading(false);
      }
    );

    // First-person drag-to-look (in-place head rotation, never clips outside room)
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDraggingLook = false;
    let pointerDownPos = { x: 0, y: 0 };
    let prevPointer = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      isDraggingLook = true;
      pointerDownPos = { x: e.clientX, y: e.clientY };
      prevPointer = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingLook) return;
      const dx = e.clientX - prevPointer.x;
      const dy = e.clientY - prevPointer.y;
      prevPointer = { x: e.clientX, y: e.clientY };

      camState.targetYaw += dx * 0.0042;
      camState.targetPitch = Math.max(-0.85, Math.min(0.75, camState.targetPitch + dy * 0.0038));
    };

    const onPointerUp = (e: PointerEvent) => {
      isDraggingLook = false;
      if (!slotMarkersGroup.visible || slotMeshes.length === 0) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(slotMeshes, false);
      if (hits.length > 0) {
        const slotName = hits[0].object.userData.slotName as string;
        setSelectedSlot(slotName);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let animId = 0;
    let frameTick = 0;
    let lastTime = performance.now();
    const tmpVec = new THREE.Vector3();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const inp = inputStateRef.current;

      // Continuous press-and-hold LOOK D-pad
      if (inp.lookYaw !== 0) {
        camState.targetYaw += inp.lookYaw * 1.45 * dt;
      }
      if (inp.lookPitch !== 0) {
        camState.targetPitch = Math.max(
          -0.85,
          Math.min(0.75, camState.targetPitch + inp.lookPitch * 1.15 * dt)
        );
      }

      // Smooth damped rotation interpolation
      const rotLerp = Math.min(1, dt * 12);
      camState.yaw += (camState.targetYaw - camState.yaw) * rotLerp;
      camState.pitch += (camState.targetPitch - camState.pitch) * rotLerp;
      camera.rotation.set(camState.pitch, camState.yaw, 0, 'YXZ');

      // Continuous press-and-hold MOVE D-pad along floor plane (clamped inside room walls)
      const bounds = sceneRefs.current?.roomBounds;
      if ((inp.moveForward !== 0 || inp.moveStrafe !== 0) && bounds) {
        const walkSpeed = 2.6;
        forwardVec.set(-Math.sin(camState.yaw), 0, -Math.cos(camState.yaw));
        rightVec.set(Math.cos(camState.yaw), 0, -Math.sin(camState.yaw));

        camera.position.addScaledVector(forwardVec, inp.moveForward * walkSpeed * dt);
        camera.position.addScaledVector(rightVec, inp.moveStrafe * walkSpeed * dt);

        camera.position.x = Math.max(bounds.min.x + 0.55, Math.min(bounds.max.x - 0.55, camera.position.x));
        camera.position.z = Math.max(bounds.min.z + 0.55, Math.min(bounds.max.z - 0.55, camera.position.z));
      }

      renderer.render(scene, camera);

      // Project 3D slots to 2D screen badges every 2 frames
      frameTick++;
      if (frameTick % 2 === 0 && slotsMetaRef.current.length > 0) {
        const w = renderer.domElement.clientWidth;
        const h = renderer.domElement.clientHeight;
        const cat = activeCategoryRef.current;
        const nextProjected: ProjectedSlot[] = slotsMetaRef.current
          .filter((s) => cat === 'all' || s.category === cat)
          .slice(0, 8)
          .map((s) => {
            tmpVec.copy(s.worldPos);
            tmpVec.y += s.name.includes('wall_art') ? 0.0 : 0.28;
            tmpVec.project(camera);
            const inFront = tmpVec.z < 1 && tmpVec.z > -1;
            const x = (tmpVec.x * 0.5 + 0.5) * w;
            const y = (-tmpVec.y * 0.5 + 0.5) * h;
            const insideBounds = x > 32 && x < w - 32 && y > 170 && y < h - 110;
            return {
              name: s.name,
              label: s.label,
              x,
              y,
              visible: inFront && insideBounds,
            };
          });
        setProjectedSlots(nextProjected);
      }
    };
    animId = requestAnimationFrame(animate);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.fov = w / h < 1 ? 68 : 56;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    return () => {
      isDisposed = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      ringGeo.dispose();
      ringMat.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Lighting preset updates
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const cfg = LIGHT_PRESETS[preset];

    refs.scene.background = new THREE.Color(cfg.bgColor);
    refs.renderer.toneMappingExposure = cfg.exposure;
    refs.ambient.color.setHex(cfg.ambientColor);
    refs.ambient.intensity = cfg.ambientIntensity;
    refs.hemi.color.setHex(cfg.hemiSky);
    refs.hemi.groundColor.setHex(cfg.hemiGround);
    refs.hemi.intensity = cfg.hemiIntensity;
    refs.sun.color.setHex(cfg.sunColor);
    refs.sun.intensity = cfg.sunIntensity;
    refs.ceilingLight.color.setHex(cfg.ceilingColor);
    refs.ceilingLight.intensity = cfg.ceilingIntensity;
    refs.accentLight.color.setHex(cfg.accentColor);
    refs.accentLight.intensity = cfg.accentIntensity;
    refs.downlightMaterials.forEach((m) => {
      m.emissive.setHex(cfg.emissiveColor);
      m.emissiveIntensity = cfg.emissiveIntensity;
    });
  }, [preset]);

  // Toggle 3D slot ring visibility & highlight selected slot
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.slotMarkersGroup.visible = showSlotRings;
    refs.slotMeshes.forEach((m) => {
      const slotName = m.userData.slotName as string;
      const meta = slotsMeta.find((s) => s.name === slotName);
      const matchesCat = activeCategory === 'all' || meta?.category === activeCategory;
      m.visible = matchesCat;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.setHex(slotName === selectedSlot ? 0x38e1ff : 0xa855f7);
    });
  }, [showSlotRings, selectedSlot, activeCategory, slotsMeta]);

  // Sync placed placeholder 3D items into slots
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    while (refs.placedGroup.children.length > 0) {
      refs.placedGroup.remove(refs.placedGroup.children[0]);
    }
    slotsMeta.forEach((slot) => {
      if (placedSlots[slot.name]) {
        const mesh = createPlaceholderMesh(slot.name, multiItemBySlot[slot.name]);
        mesh.position.copy(slot.worldPos);
        mesh.quaternion.copy(slot.worldQuat);
        refs.placedGroup.add(mesh);
      }
    });
  }, [placedSlots, multiItemBySlot, slotsMeta]);

  const handleTogglePlaceSlot = (slotName: string, multiKind?: MultiItemType) => {
    if (multiKind) {
      setMultiItemBySlot((prev) => ({ ...prev, [slotName]: multiKind }));
      setPlacedSlots((prev) => ({ ...prev, [slotName]: true }));
      const itemLabel = MULTI_ITEMS.find((i) => i.id === multiKind)?.label || multiKind;
      showToast(`Placed ${itemLabel}`);
      return;
    }
    setPlacedSlots((prev) => {
      const next = !prev[slotName];
      const info = classifySlot(slotName);
      showToast(next ? `Placed ${info.defaultItemName} in ${info.label}` : `Removed item from ${info.label}`);
      return { ...prev, [slotName]: next };
    });
  };

  const handleCycleView = () => {
    const refs = sceneRefs.current;
    if (!refs || !refs.roomBounds) return;
    const { center, size, min, max } = refs.roomBounds;
    const views = [
      {
        name: 'Room View',
        pos: new THREE.Vector3(center.x, min.y + 1.48, max.z - size.z * 0.14),
        yaw: 0,
        pitch: -0.04,
      },
      {
        name: 'Table View',
        pos: new THREE.Vector3(center.x, min.y + 1.38, center.z + 1.65),
        yaw: 0,
        pitch: -0.35,
      },
      {
        name: 'Fireplace',
        pos: new THREE.Vector3(center.x + 1.15, min.y + 1.45, center.z + 0.35),
        yaw: Math.PI / 2 - 0.15,
        pitch: -0.1,
      },
      {
        name: 'Door & Art',
        pos: new THREE.Vector3(center.x - 1.0, min.y + 1.45, center.z + 0.4),
        yaw: -Math.PI / 2 + 0.1,
        pitch: -0.05,
      },
    ];
    const nextIdx = (viewIndex + 1) % views.length;
    setViewIndex(nextIdx);
    const v = views[nextIdx];
    refs.camera.position.copy(v.pos);
    refs.camState.targetYaw = v.yaw;
    refs.camState.targetPitch = v.pitch;
    showToast(`Camera: ${v.name}`);
  };

  const handleResetView = () => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.camera.position.copy(refs.defaultCamPos);
    refs.camState.targetYaw = refs.defaultYaw;
    refs.camState.targetPitch = refs.defaultPitch;
    setViewIndex(0);
  };

  const handleSaveDress = () => {
    localStorage.setItem('rvstrangers_character_dress', JSON.stringify(dress));
    setShowDressModal(false);
    showToast(`Saved ${dress.outfit} character style!`);
  };

  const selectedSlotMeta = slotsMeta.find((s) => s.name === selectedSlot);

  return (
    <div className="fixed inset-0 z-0 w-full h-[100dvh] overflow-hidden bg-[#120621] select-none">
      {/* Full-bleed 3D Room Canvas */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Projected 3D Floating Slot '+' Badges */}
      {showSlotRings && !isLoading && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {projectedSlots.map((p) =>
            p.visible ? (
              <button
                key={p.name}
                onClick={() => setSelectedSlot(p.name)}
                style={{ left: `${p.x}px`, top: `${p.y}px` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 pointer-events-auto group"
              >
                <span className="px-1.5 py-0.5 rounded-md bg-[#130824]/85 border border-white/20 text-[9px] font-bold text-white whitespace-nowrap shadow">
                  {p.label}
                </span>
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center border-2 shadow-lg transition-transform group-hover:scale-110 ${
                    selectedSlot === p.name
                      ? 'bg-gradient-to-br from-[#38E1FF] to-[#EC4899] border-white scale-110'
                      : placedSlots[p.name]
                        ? 'bg-emerald-500/90 border-white/80'
                        : 'bg-gradient-to-br from-[#7C3AED] to-[#38E1FF] border-white/75'
                  }`}
                >
                  {placedSlots[p.name] ? (
                    <Check className="w-3.5 h-3.5 text-white" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-white" />
                  )}
                </span>
              </button>
            ) : null
          )}
        </div>
      )}

      {/* Top Action Strip (Below TopNav): Exit Home, Slots Toggle, Character Dress, Lighting */}
      <div className="fixed top-[66px] sm:top-[74px] inset-x-3 sm:inset-x-5 z-20 flex items-center justify-between gap-1.5 pointer-events-none">
        <div className="flex items-center gap-1.5 pointer-events-auto">
          <button
            onClick={() => setScreen('dashboard')}
            className="px-2.5 py-1.5 rounded-full bg-rose-500/85 hover:bg-rose-500 text-white border border-white/30 text-[11px] font-extrabold flex items-center gap-1 shadow-lg backdrop-blur-md transition-all active:scale-95"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Exit Home</span>
          </button>

          <button
            onClick={() => setShowSlotsDrawer((v) => !v)}
            className={`px-2.5 py-1.5 rounded-full text-[11px] font-extrabold flex items-center gap-1 border backdrop-blur-md shadow-lg transition-all ${
              showSlotsDrawer
                ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/40'
                : 'bg-[#140724]/75 text-purple-100 border-white/15'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Slots</span>
          </button>

          <button
            onClick={() => setShowDressModal(true)}
            className="px-2.5 py-1.5 rounded-full bg-[#140724]/75 hover:bg-[#1E0B38]/90 text-amber-200 border border-amber-300/35 text-[11px] font-extrabold flex items-center gap-1 shadow-lg backdrop-blur-md transition-all active:scale-95"
          >
            <Shirt className="w-3.5 h-3.5" />
            <span>Dress</span>
          </button>
        </div>

        <div className="flex items-center gap-1 pointer-events-auto">
          {([
            { id: 'cozy', Icon: Flame },
            { id: 'daylight', Icon: Sun },
            { id: 'neon', Icon: Sparkles },
          ] as const).map(({ id, Icon }) => (
            <button
              key={id}
              onClick={() => setPreset(id)}
              title={id}
              className={`p-1.5 rounded-full border backdrop-blur-md shadow-lg transition-all ${
                preset === id
                  ? 'bg-gradient-to-r from-[#9D50FF] to-[#EC4899] text-white border-white/50'
                  : 'bg-[#140724]/70 text-purple-100/85 border-white/15'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
            </button>
          ))}
          <button
            onClick={handleResetView}
            title="Reset camera"
            className="p-1.5 rounded-full bg-[#140724]/70 border border-white/15 text-purple-100/85 backdrop-blur-md shadow-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Top Collapsible ROOM SLOTS Panel */}
      {showSlotsDrawer && (
        <div className="fixed top-[104px] sm:top-[114px] inset-x-3 sm:inset-x-5 z-20 rounded-2xl bg-[#140B24]/82 backdrop-blur-xl border border-white/15 shadow-2xl p-2.5 pointer-events-auto">
          <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
            <span className="text-[11px] font-extrabold tracking-wide text-white uppercase">
              Room Slots ({slotsMeta.length})
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-purple-200/85">
                Slots Occupied: {occupiedCount} / {slotsMeta.length}
              </span>
              <button
                onClick={() => setShowSlotRings((v) => !v)}
                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-cyan-200 border border-white/15"
              >
                {showSlotRings ? 'Hide Markers' : 'Show Markers'}
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1.5">
            {([
              { id: 'all', label: 'All Slots' },
              { id: 'multi', label: 'Multi-Slot' },
              { id: 'seating', label: 'Seating' },
              { id: 'tables', label: 'Tables' },
              { id: 'decor', label: 'Decor' },
              { id: 'lighting', label: 'Lighting' },
              { id: 'walls', label: 'Walls' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveCategory(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap transition-all ${
                  activeCategory === tab.id
                    ? 'bg-white/20 text-white border border-white/30'
                    : 'text-purple-200/70 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-0.5">
            {filteredSlots.map((slot) => {
              const isPlaced = !!placedSlots[slot.name];
              const isSel = selectedSlot === slot.name;
              return (
                <button
                  key={slot.name}
                  onClick={() => {
                    setSelectedSlot(slot.name);
                    handleTogglePlaceSlot(slot.name);
                  }}
                  className={`shrink-0 min-w-[132px] px-2.5 py-2 rounded-xl border flex items-center justify-between gap-2 text-left transition-all ${
                    isSel
                      ? 'bg-[#2B194D]/95 border-[#38E1FF]'
                      : 'bg-white/5 border-white/10 hover:bg-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[10px] font-extrabold text-white truncate">
                      {slot.label}
                    </p>
                    <p className="text-[9px] text-purple-200/75 capitalize">
                      {isPlaced ? 'Placed' : slot.category}
                    </p>
                  </div>
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-sm shrink-0 border ${
                      isPlaced
                        ? 'bg-emerald-500/20 border-emerald-400/50'
                        : 'bg-white/10 border-white/15'
                    }`}
                  >
                    {isPlaced ? slot.emoji : <Plus className="w-3.5 h-3.5 text-purple-200" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected Slot Quick Bar (with Multi-Slot item picker for table/cupboard/shelf) */}
      {selectedSlotMeta && (
        <div className="fixed bottom-[132px] left-1/2 -translate-x-1/2 z-20 max-w-[92vw] px-3.5 py-2 rounded-2xl bg-[#140B24]/92 border border-white/20 backdrop-blur-xl shadow-2xl flex flex-col gap-2 pointer-events-auto">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-base">{selectedSlotMeta.emoji}</span>
              <div>
                <p className="text-[11px] font-extrabold text-white">{selectedSlotMeta.label}</p>
                <p className="text-[10px] text-purple-200/75">{selectedSlotMeta.defaultItemName}</p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {selectedSlotMeta.category !== 'multi' && (
                <button
                  onClick={() => handleTogglePlaceSlot(selectedSlotMeta.name)}
                  className={`px-3 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1 ${
                    placedSlots[selectedSlotMeta.name]
                      ? 'bg-rose-500/80 text-white'
                      : 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white'
                  }`}
                >
                  {placedSlots[selectedSlotMeta.name] ? (
                    <>
                      <Trash2 className="w-3 h-3" /> Remove
                    </>
                  ) : (
                    <>
                      <Plus className="w-3 h-3" /> Place
                    </>
                  )}
                </button>
              )}
              {selectedSlotMeta.category === 'multi' && placedSlots[selectedSlotMeta.name] && (
                <button
                  onClick={() => handleTogglePlaceSlot(selectedSlotMeta.name)}
                  className="px-2.5 py-1 rounded-full bg-rose-500/80 text-white text-[10px] font-extrabold flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Clear
                </button>
              )}
              <button
                onClick={() => setSelectedSlot(null)}
                className="text-purple-200/70 hover:text-white p-0.5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {selectedSlotMeta.category === 'multi' && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {MULTI_ITEMS.map((item) => {
                const active =
                  placedSlots[selectedSlotMeta.name] &&
                  (multiItemBySlot[selectedSlotMeta.name] || 'lamp') === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleTogglePlaceSlot(selectedSlotMeta.name, item.id)}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-bold flex items-center gap-1 whitespace-nowrap border transition-all ${
                      active
                        ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/50'
                        : 'bg-white/10 text-purple-100 border-white/15 hover:bg-white/15'
                    }`}
                  >
                    <span>{item.emoji}</span>
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Bottom Controls: Larger Analog Drag Joysticks for LOOK (left) & MOVE (right) */}
      <div className="fixed bottom-4 inset-x-3 sm:inset-x-5 z-20 flex items-end justify-between pointer-events-none">
        <div className="flex items-end gap-2.5 pointer-events-auto">
          <VirtualJoystick
            label="LOOK"
            icon={<Eye className="w-4 h-4 text-white" />}
            accentClass="from-[#9D50FF] to-[#EC4899]"
            onChange={(nx, ny) => {
              inputStateRef.current.lookYaw = -nx;
              inputStateRef.current.lookPitch = ny;
            }}
          />

          <div className="flex flex-col gap-1.5 mb-2">
            <div className="px-2.5 py-1 rounded-xl bg-[#140B24]/75 border border-white/15 backdrop-blur-md text-[10px] font-extrabold text-emerald-300 flex items-center gap-1.5 shadow-lg">
              <Footprints className="w-3.5 h-3.5" />
              <span>Walk</span>
            </div>
            <button
              onClick={handleCycleView}
              className="px-2.5 py-1.5 rounded-xl bg-[#140B24]/75 border border-white/20 backdrop-blur-md text-[10px] font-extrabold text-purple-100 flex items-center gap-1.5 shadow-lg hover:bg-[#1E1036]"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>View</span>
            </button>
          </div>
        </div>

        {/* Right: Larger Analog Drag MOVE Joystick */}
        <div className="pointer-events-auto">
          <VirtualJoystick
            label="MOVE"
            icon={<Footprints className="w-4 h-4 text-white" />}
            accentClass="from-[#38E1FF] to-[#7C3AED]"
            onChange={(nx, ny) => {
              inputStateRef.current.moveStrafe = nx;
              inputStateRef.current.moveForward = ny;
            }}
          />
        </div>
      </div>

      {/* Character Dress & Wardrobe Modal */}
      {showDressModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl bg-[#1A0D30] border border-white/20 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Shirt className="w-5 h-5 text-amber-300" />
                <h3 className="text-sm font-extrabold text-white">Character Wardrobe</h3>
              </div>
              <button
                onClick={() => setShowDressModal(false)}
                className="p-1 rounded-full bg-white/10 text-purple-200 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-2xl border-2 border-white/30 flex items-center justify-center text-xl shadow-inner"
                style={{ background: `linear-gradient(135deg, ${dress.topColor}, ${dress.bottomColor})` }}
              >
                🧍
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">{dress.outfit}</p>
                <p className="text-[11px] text-purple-200/75">
                  {dress.headwear !== 'None' ? `${dress.headwear} • ` : ''}{dress.accessory}
                </p>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-purple-200/70">Outfit Style</label>
              <div className="grid grid-cols-2 gap-1.5 mt-1">
                {['Cozy Lounge', 'Streetwear', 'Cyber Neon', 'Smart Casual'].map((o) => (
                  <button
                    key={o}
                    onClick={() => setDress((d) => ({ ...d, outfit: o }))}
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                      dress.outfit === o
                        ? 'bg-gradient-to-r from-[#9D50FF] to-[#EC4899] text-white border-white/40'
                        : 'bg-white/5 text-purple-200 border-white/10'
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-purple-200/70">Top / Jacket Color</label>
              <div className="flex items-center gap-2 mt-1">
                {['#9D50FF', '#EC4899', '#38BDF8', '#F59E0B', '#10B981', '#F8FAFC'].map((c) => (
                  <button
                    key={c}
                    onClick={() => setDress((d) => ({ ...d, topColor: c }))}
                    style={{ backgroundColor: c }}
                    className={`w-7 h-7 rounded-full border-2 transition-transform ${
                      dress.topColor === c ? 'border-white scale-110' : 'border-white/25'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold uppercase text-purple-200/70">Headwear</label>
                <select
                  value={dress.headwear}
                  onChange={(e) => setDress((d) => ({ ...d, headwear: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-[#271645] border border-white/15 px-2.5 py-1.5 text-xs text-white font-bold"
                >
                  <option>None</option>
                  <option>Beanie</option>
                  <option>Baseball Cap</option>
                  <option>Headphones</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] font-bold uppercase text-purple-200/70">Accessory</label>
                <select
                  value={dress.accessory}
                  onChange={(e) => setDress((d) => ({ ...d, accessory: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-[#271645] border border-white/15 px-2.5 py-1.5 text-xs text-white font-bold"
                >
                  <option>Round Glasses</option>
                  <option>Shades</option>
                  <option>Gold Chain</option>
                  <option>None</option>
                </select>
              </div>
            </div>

            <button
              onClick={handleSaveDress}
              className="w-full py-2.5 rounded-2xl bg-gradient-to-r from-[#38E1FF] via-[#9D50FF] to-[#EC4899] text-white text-xs font-extrabold shadow-lg"
            >
              Save Character Look
            </button>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#120621]/90 backdrop-blur-sm z-30">
          <Loader2 className="w-7 h-7 text-accent-light animate-spin" />
          <span className="text-xs font-bold text-purple-200/90">Loading Room...</span>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center bg-[#120621]/95 z-30">
          <p className="text-xs font-bold text-rose-300">{loadError}</p>
        </div>
      )}
    </div>
  );
};
