import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Loader2,
  Plus,
  LogOut,
  Shirt,
  Layers,
  Eye,
  Footprints,
  Camera,
  Trash2,
  X,
  Crosshair,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { api, API_BASE_URL } from '../services/api';
import { DiamondIcon } from './DiamondIcon';
import { CoinIcon } from './CoinIcon';
import { startLiveFaceTracker, LiveFaceState } from '../utils/liveFaceTracker';

type LightPresetId = 'cozy' | 'daylight' | 'neon';
type SlotCategory = 'all_options' | 'multi' | 'seating' | 'tables' | 'decor' | 'lighting' | 'walls';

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

const TABLE_KNEE_CLEARANCE = 0.40;

interface SlotVariant {
  id: string;
  label: string;
  emoji: string;
  color: number;
  accent?: number;
  price?: string;
  priceCurrency?: 'NONE' | 'COINS' | 'DIAMONDS';
  priceAmount?: number;
  assetUrl?: string;
}

const DEFAULT_ASSIGNED_SLOTS: Record<string, string> = {
  SLOT_ceiling_light_01: 'default_pendant',
  SLOT_center_desk_01: 'default_oak',
  SLOT_table_chairs: 'default_wood',
  SLOT_curtains: 'default_charcoal',
  SLOT_fireplace: 'default_fire',
  SLOT_window_view: 'default_garden',
  SLOT_walls: 'default_plaster',
  SLOT_center_mat: 'default_mat',
};

const LIGHT_COLOR_OPTIONS: { id: string; label: string; color: number; price: string }[] = [
  { id: 'warm_amber', label: 'Warm Amber', color: 0xffd29d, price: 'Free' },
  { id: 'pure_white', label: 'Pure White', color: 0xffffff, price: '🪙 100' },
  { id: 'cyber_cyan', label: 'Cyber Cyan', color: 0x38e1ff, price: '💎 15' },
  { id: 'rose_pink', label: 'Rose Pink', color: 0xf472b6, price: '💎 15' },
  { id: 'emerald_glow', label: 'Emerald', color: 0x34d399, price: '💎 20' },
];

const SLOT_VARIANTS: Record<string, SlotVariant[]> = {
  multi: [],
  seating: [],
  table_chairs: [
    { id: 'default_wood', label: 'Default Wood', emoji: '🪑', color: 0x8b5a3c, accent: 0x3b5b7a, price: 'Free', priceCurrency: 'NONE', priceAmount: 0 },
  ],
  desk: [
    { id: 'default_oak', label: 'Default Oak', emoji: '🪵', color: 0xc29568, price: 'Free', priceCurrency: 'NONE', priceAmount: 0 },
  ],
  tables: [],
  decor: [],
  ceiling_light: [
    { id: 'default_pendant', label: 'Default Pendant', emoji: '💡', color: 0xf5e6cc, accent: 0x26262b, price: 'Free', priceCurrency: 'NONE', priceAmount: 0 },
  ],
  lighting: [],
  fireplace: [
    { id: 'default_fire', label: 'Warm Fire', emoji: '🔥', color: 0xff7b29, accent: 0xffaa44, price: 'Free' },
    { id: 'golden_ember', label: 'Golden Ember', emoji: '✨', color: 0xfbbf24, accent: 0xf59e0b, price: '🪙 150' },
    { id: 'blue_plasma', label: 'Blue Flame', emoji: '💙', color: 0x38bdf8, accent: 0x0ea5e9, price: '💎 15' },
    { id: 'purple_arcane', label: 'Purple Flame', emoji: '🔮', color: 0xa855f7, accent: 0xec4899, price: '💎 20' },
    { id: 'off', label: 'Fire Off', emoji: '🌑', color: 0x1e1b2e, price: 'Free' },
  ],
  curtains: [
    { id: 'default_charcoal', label: 'Default Charcoal', emoji: '🪟', color: 0xffffff, price: 'Free', priceCurrency: 'NONE', priceAmount: 0 },
  ],
  window_view: [
    { id: 'default_garden', label: 'Default Garden', emoji: '🌳', color: 0x4ade80, price: 'Free', priceCurrency: 'NONE', priceAmount: 0 },
  ],
  walls_color: [
    { id: 'default_plaster', label: 'Default Plaster', emoji: '🧱', color: 0xffffff, price: 'Free' },
    { id: 'soft_sage', label: 'Soft Sage', emoji: '🌿', color: 0xcbd5c0, price: '🪙 120' },
    { id: 'dusty_lavender', label: 'Lavender', emoji: '💜', color: 0xd8ccea, price: '🪙 150' },
    { id: 'terracotta', label: 'Terracotta', emoji: '🧡', color: 0xe0b5a4, price: '🪙 150' },
    { id: 'midnight_slate', label: 'Slate Blue', emoji: '🌑', color: 0x7c859e, price: '🪙 180' },
    { id: 'warm_sand', label: 'Warm Sand', emoji: '🏖️', color: 0xf2e3ce, price: '🪙 120' },
  ],
  walls: [],
  center_mat: [
    { id: 'default_mat', label: 'Default Sand', emoji: '🧶', color: 0xc9bfa8, price: 'Free' },
    { id: 'soft_cream', label: 'Soft Cream', emoji: '🤍', color: 0xf4efe6, price: '🪙 120' },
    { id: 'warm_terracotta', label: 'Terracotta', emoji: '🧡', color: 0xd98a6c, price: '🪙 150' },
    { id: 'sage_mist', label: 'Sage Mist', emoji: '🌿', color: 0xa7bca9, price: '🪙 150' },
    { id: 'charcoal_weave', label: 'Charcoal', emoji: '🖤', color: 0x4b5563, price: '🪙 180' },
    { id: 'midnight_navy', label: 'Midnight Navy', emoji: '💙', color: 0x3b5998, price: '💎 15' },
    { id: 'royal_plum', label: 'Royal Plum', emoji: '💜', color: 0x6d3b8e, price: '💎 20' },
  ],
};

const CATEGORY_CARDS: {
  id: Exclude<SlotCategory, 'all_options' | 'all'>;
  label: string;
  iconFile: string;
}[] = [
  { id: 'multi', label: 'Multi-Slot', iconFile: 'multi-slot.webp' },
  { id: 'seating', label: 'Seating', iconFile: 'seating.webp' },
  { id: 'tables', label: 'Tables', iconFile: 'tables.webp' },
  { id: 'decor', label: 'Decor', iconFile: 'decor.webp' },
  { id: 'lighting', label: 'Lighting', iconFile: 'lighting.webp' },
  { id: 'walls', label: 'Walls', iconFile: 'walls.webp' },
];

interface SlotMeta {
  name: string;
  label: string;
  category: Exclude<SlotCategory, 'all_options' | 'all'>;
  variantGroup: keyof typeof SLOT_VARIANTS;
  emoji: string;
  worldPos: THREE.Vector3;
  worldQuat: THREE.Quaternion;
  anchorType: 'floor' | 'ceiling' | 'wall';
}

interface ProjectedSlot {
  name: string;
  label: string;
  x: number;
  y: number;
  visible: boolean;
}

type CharacterId = 'alex' | 'charles' | 'lena' | 'sofia';

const CHARACTER_OPTIONS: { id: CharacterId; label: string }[] = [
  { id: 'alex', label: 'Alex' },
  { id: 'charles', label: 'Charles' },
  { id: 'lena', label: 'Lena' },
  { id: 'sofia', label: 'Sofia' },
];

interface CharacterDressState {
  characterId: CharacterId;
  character: string;
  topColor: string;
  bottomColor: string;
  expression: string;
  animation: 'Idle' | 'Wave' | 'Typing' | 'Sit';
}

const DEFAULT_DRESS: CharacterDressState = {
  characterId: 'alex',
  character: 'Alex (Default)',
  topColor: '#FFFFFF',
  bottomColor: '#FFFFFF',
  expression: 'Basis',
  animation: 'Idle',
};

const EXPRESSION_OPTIONS = [
  { id: 'Basis', label: 'Neutral', emoji: '😐' },
  { id: 'Fcl_ALL_Joy', label: 'Joy', emoji: '😄' },
  { id: 'Fcl_ALL_Fun', label: 'Fun', emoji: '😊' },
  { id: 'Fcl_ALL_Surprised', label: 'Surprised', emoji: '😮' },
  { id: 'Fcl_ALL_Angry', label: 'Angry', emoji: '😠' },
  { id: 'Fcl_ALL_Sorrow', label: 'Sorrow', emoji: '😢' },
];

type ExternalAnimId = 'BreathingIdle' | 'SittingLaughing' | 'BreathingSittingLaughing';
const EXTERNAL_ANIMS: Record<
  ExternalAnimId,
  { label: string; toast: string; file: string; clipMatch?: (a: THREE.AnimationClip) => boolean }
> = {
  BreathingIdle: {
    label: 'Idle',
    toast: 'Breathing Idle',
    file: '3D/animations/breathing_idle.glb?v=4',
    clipMatch: (a) => a.name.toLowerCase().includes('retarget'),
  },
  SittingLaughing: {
    label: 'Sitting Laughing',
    toast: 'Sitting Laughing',
    file: '3D/animations/sitting_laughing.glb?v=1',
    clipMatch: (a) => a.name.startsWith('Armature|') && a.name.toLowerCase().includes('retarget'),
  },
  BreathingSittingLaughing: {
    label: 'Breathing Sitting',
    toast: 'Breathing Sitting Laughing',
    file: '3D/animations/breathing_sitting_laughing.glb?v=1',
  },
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
      <div className="w-16 h-16 rounded-full border border-white/10 pointer-events-none" />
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
  category: Exclude<SlotCategory, 'all_options' | 'all'>;
  variantGroup: keyof typeof SLOT_VARIANTS;
  emoji: string;
  anchorType: 'floor' | 'ceiling' | 'wall';
} {
  const n = slotName.toLowerCase();
  if (n.includes('multi_table')) return { label: 'Table Top', category: 'multi', variantGroup: 'multi', emoji: '💡', anchorType: 'floor' };
  if (n.includes('multi_cupboard')) return { label: `Cupboard ${slotName.slice(-2)}`, category: 'multi', variantGroup: 'multi', emoji: '📚', anchorType: 'floor' };
  if (n.includes('multi_shelf')) return { label: `Shelf ${slotName.slice(-2)}`, category: 'multi', variantGroup: 'multi', emoji: '🏺', anchorType: 'floor' };
  if (n.includes('table_chairs')) return { label: 'Table Chairs', category: 'seating', variantGroup: 'table_chairs', emoji: '🪑', anchorType: 'floor' };
  if (n.includes('sofa')) return { label: 'Sofa', category: 'seating', variantGroup: 'seating', emoji: '🛋️', anchorType: 'floor' };
  if (n.includes('chair')) return { label: `Chair ${slotName.slice(-2)}`, category: 'seating', variantGroup: 'seating', emoji: '🪑', anchorType: 'floor' };
  if (n.includes('desk')) return { label: 'Card Table', category: 'tables', variantGroup: 'desk', emoji: '🪵', anchorType: 'floor' };
  if (n.includes('side_table')) return { label: `Side Table ${slotName.slice(-2)}`, category: 'tables', variantGroup: 'tables', emoji: '☕', anchorType: 'floor' };
  if (n.includes('cupboard')) return { label: 'Cupboard', category: 'tables', variantGroup: 'tables', emoji: '🗄️', anchorType: 'floor' };
  if (n.includes('plant')) return { label: `Plant ${slotName.slice(-2)}`, category: 'decor', variantGroup: 'decor', emoji: '🪴', anchorType: 'floor' };
  if (n.includes('ceiling_light')) return { label: 'Ceiling Light', category: 'lighting', variantGroup: 'ceiling_light', emoji: '✨', anchorType: 'ceiling' };
  if (n.includes('fireplace')) return { label: 'Fireplace Fire', category: 'lighting', variantGroup: 'fireplace', emoji: '🔥', anchorType: 'floor' };
  if (n.includes('curtain')) return { label: 'Curtain Color', category: 'walls', variantGroup: 'curtains', emoji: '🪟', anchorType: 'wall' };
  if (n.includes('window_view')) return { label: 'Window View', category: 'walls', variantGroup: 'window_view', emoji: '🌄', anchorType: 'wall' };
  if (n.includes('slot_walls')) return { label: 'Wall Color', category: 'walls', variantGroup: 'walls_color', emoji: '🎨', anchorType: 'wall' };
  if (n.includes('center_mat')) return { label: 'Room Mat', category: 'decor', variantGroup: 'center_mat', emoji: '🧶', anchorType: 'floor' };
  if (n.includes('lamp')) return { label: `Floor Lamp ${slotName.slice(-2)}`, category: 'lighting', variantGroup: 'lighting', emoji: '💡', anchorType: 'floor' };
  if (n.includes('wall_art')) return { label: `Wall Art ${slotName.slice(-2)}`, category: 'walls', variantGroup: 'walls', emoji: '🖼️', anchorType: 'wall' };
  return { label: slotName.replace(/^SLOT_/, ''), category: 'decor', variantGroup: 'decor', emoji: '📦', anchorType: 'floor' };
}

function createVariantMesh(slot: SlotMeta, variant: SlotVariant): THREE.Group {
  const group = new THREE.Group();
  const n = slot.name.toLowerCase();
  const mainMat = new THREE.MeshStandardMaterial({ color: variant.color, roughness: 0.55 });
  const accentMat = new THREE.MeshStandardMaterial({ color: variant.accent ?? 0x26262b, roughness: 0.45 });

  if (n.includes('multi_')) {
    if (variant.id === 'lamp') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.03, 14), accentMat);
      base.position.y = 0.015;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 10), accentMat);
      stem.position.y = 0.13;
      const shadeMat = new THREE.MeshStandardMaterial({
        color: variant.color,
        emissive: variant.color,
        emissiveIntensity: 1.4,
        roughness: 0.5,
      });
      const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 0.14, 16), shadeMat);
      shade.position.y = 0.27;
      group.add(base, stem, shade);
    } else if (variant.id === 'books') {
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.17), mainMat);
      b1.position.y = 0.02;
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.035, 0.15), accentMat);
      b2.position.set(0.01, 0.058, 0);
      b2.rotation.y = 0.18;
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.14), new THREE.MeshStandardMaterial({ color: 0xe6dfd5, roughness: 0.8 }));
      b3.position.set(-0.01, 0.09, 0.01);
      b3.rotation.y = -0.14;
      group.add(b1, b2, b3);
    } else if (variant.id === 'vase') {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.085, 0.22, 14), mainMat);
      body.position.y = 0.11;
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.07, 14), mainMat);
      neck.position.y = 0.24;
      group.add(body, neck);
    } else if (variant.id === 'plant') {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.06, 0.13, 12), accentMat);
      pot.position.y = 0.065;
      const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), mainMat);
      crown.position.y = 0.19;
      group.add(pot, crown);
    } else {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.10, 12), mainMat);
      cup.position.y = 0.05;
      const coffee = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.005, 12), accentMat);
      coffee.position.y = 0.098;
      group.add(cup, coffee);
    }
    return group;
  }

  if (n.includes('sofa')) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.38, 0.82), mainMat);
    base.position.y = 0.22;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.42, 0.18), mainMat);
    back.position.set(0, 0.56, -0.32);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.52, 0.82), mainMat);
    armL.position.set(-0.87, 0.32, 0);
    const armR = armL.clone();
    armR.position.x = 0.87;
    group.add(base, back, armL, armR);
  } else if (n.includes('desk')) {
    const radius = variant.id === 'table_8p' ? 1.05 : variant.id === 'table_4p' ? 0.85 : 0.72;
    const topGeo =
      variant.id === 'table_4p'
        ? new THREE.BoxGeometry(radius * 1.8, 0.06, radius * 1.8)
        : new THREE.CylinderGeometry(radius, radius, 0.06, 24);
    const top = new THREE.Mesh(topGeo, mainMat);
    top.position.y = 0.44;
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.4, 16), mainMat);
    leg.position.y = 0.2;
    group.add(top, leg);
  } else if (n.includes('plant')) {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.16, 0.36, 12), accentMat);
    pot.position.y = 0.18;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 8), new THREE.MeshStandardMaterial({ color: 0x7c5838, roughness: 0.7 }));
    stem.position.y = 0.62;
    const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.28, 0), mainMat);
    crown1.position.y = 0.96;
    const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.2, 0), mainMat);
    crown2.position.set(0.12, 0.78, 0.08);
    group.add(pot, stem, crown1, crown2);
  } else if (n.includes('ceiling_light')) {
    const shadeMat = new THREE.MeshStandardMaterial({
      color: variant.color,
      emissive: variant.color,
      emissiveIntensity: 1.5,
      roughness: 0.35,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 10, 28), shadeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -0.55;
    group.add(ring);
  } else if (n.includes('lamp')) {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.04, 12), accentMat);
    base.position.y = 0.02;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.45, 8), accentMat);
    pole.position.y = 0.74;
    const shadeMat = new THREE.MeshStandardMaterial({
      color: variant.color,
      emissive: variant.color,
      emissiveIntensity: 1.4,
      roughness: 0.5,
    });
    const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 0.24, 12), shadeMat);
    shade.position.y = 1.48;
    group.add(base, pole, shade);
  } else if (n.includes('wall_art')) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.04), accentMat);
    const canvas = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.95, 0.05), mainMat);
    group.add(frame, canvas);
  } else {
    const w = n.includes('cupboard') ? 1.1 : 0.48;
    const h = n.includes('cupboard') ? 0.78 : 0.52;
    const d = n.includes('cupboard') ? 0.42 : 0.48;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
    body.position.y = h / 2;
    group.add(body);
  }
  return group;
}

type SurfaceMaterialEntry = {
  mat: THREE.MeshStandardMaterial;
  defaultHex: number;
  defaultMap: THREE.Texture | null;
  neutralMap: THREE.Texture | null;
};

function createNeutralGrainMap(srcMap: THREE.Texture | null): THREE.Texture | null {
  if (!srcMap || !srcMap.image) return null;
  try {
    const img = srcMap.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap;
    const srcW = (img as any).width || 256;
    const srcH = (img as any).height || 256;
    const w = Math.min(512, Math.max(1, srcW));
    const h = Math.min(512, Math.max(1, srcH));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const data = imgData.data;
    let sumLum = 0;
    const count = w * h;
    for (let i = 0; i < data.length; i += 4) {
      sumLum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    const avgLum = sumLum / Math.max(1, count);
    const gain = avgLum > 1 ? 236 / avgLum : 1;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      const v = Math.min(255, Math.max(0, Math.round(lum * gain)));
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
    ctx.putImageData(imgData, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = srcMap.wrapS;
    tex.wrapT = srcMap.wrapT;
    tex.repeat.copy(srcMap.repeat);
    tex.offset.copy(srcMap.offset);
    tex.rotation = srcMap.rotation;
    tex.flipY = srcMap.flipY;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  } catch {
    return null;
  }
}

function brightenCustomAsset(root: THREE.Object3D, envMap?: THREE.Texture | null) {
  root.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const next = mats.map((m) => {
        if (!(m instanceof THREE.MeshStandardMaterial)) return m;
        const c = m.clone();
        if (envMap) {
          c.envMap = envMap;
          c.envMapIntensity = 0.85;
        }
        if (c.metalness > 0.6) {
          c.metalness = 0.5;
          c.roughness = Math.max(c.roughness, 0.35);
        }
        c.needsUpdate = true;
        return c;
      });
      mesh.material = Array.isArray(mesh.material) ? next : next[0];
    }
  });
}

function applySurfaceVariant(entries: SurfaceMaterialEntry[], isDefault: boolean, colorHex: number) {
  entries.forEach((entry) => {
    if (isDefault) {
      entry.mat.map = entry.defaultMap;
      entry.mat.color.setHex(entry.defaultHex);
    } else {
      if (!entry.neutralMap && entry.defaultMap) {
        entry.neutralMap = createNeutralGrainMap(entry.defaultMap);
      }
      entry.mat.map = entry.neutralMap;
      entry.mat.color.setHex(colorHex);
    }
    entry.mat.needsUpdate = true;
  });
}

export const HomeRoomView: React.FC = () => {
  const { setScreen, showToast, token, isGuest } = useGameStore();
  const mountRef = useRef<HTMLDivElement>(null);
  const charLoadSeqRef = useRef(0);
  const roomModelCacheRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const windowTexCacheRef = useRef<Map<string, THREE.Texture>>(new Map());
  const loadingModelUrlsRef = useRef<Set<string>>(new Set());
  const thumbRendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const slotScrollRef = useRef<HTMLDivElement>(null);
  const [slotScrollEdges, setSlotScrollEdges] = useState<{ canLeft: boolean; canRight: boolean }>({
    canLeft: false,
    canRight: false,
  });

  const syncSlotScrollEdges = () => {
    const el = slotScrollRef.current;
    if (!el) {
      setSlotScrollEdges({ canLeft: false, canRight: false });
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setSlotScrollEdges({
      canLeft: el.scrollLeft > 4,
      canRight: maxScroll > 4 && el.scrollLeft < maxScroll - 4,
    });
  };

  const [isLoading, setIsLoading] = useState(true);
  const [showLoaderOverlay, setShowLoaderOverlay] = useState(true);
  const [roomBaseReady, setRoomBaseReady] = useState(false);
  const [charReady, setCharReady] = useState(false);
  const [dbReady, setDbReady] = useState(false);
  const [liveMode, setLiveMode] = useState(false);
  const [liveModeLoading, setLiveModeLoading] = useState(false);
  const liveVideoRef = useRef<HTMLVideoElement | null>(null);
  const liveStopRef = useRef<(() => void) | null>(null);
  const liveFaceRef = useRef<{ active: boolean; state: LiveFaceState }>({
    active: false,
    state: { pitch: 0, yaw: 0, roll: 0, eyePitch: 0, eyeYaw: 0, morphs: {} },
  });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ownedRoomItems, setOwnedRoomItems] = useState<Set<string>>(new Set());
  const [dbRoomItemsBySlot, setDbRoomItemsBySlot] = useState<Record<string, SlotVariant[]>>({});
  const [buyingItemId, setBuyingItemId] = useState<string | null>(null);
  const [modelLoadTick, setModelLoadTick] = useState(0);
  const [thumbUrls, setThumbUrls] = useState<Record<string, string>>({});
  const [showEditor, setShowEditor] = useState(true);
  const [showSlotRings, setShowSlotRings] = useState(true);
  const [activeCategory, setActiveCategory] = useState<SlotCategory>('all_options');
  const [slotsMeta, setSlotsMeta] = useState<SlotMeta[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [assignedBySlot, setAssignedBySlot] = useState<Record<string, string>>(() => ({
    ...DEFAULT_ASSIGNED_SLOTS,
  }));
  const [previewBySlot, setPreviewBySlot] = useState<Record<string, string>>({});
  const effectiveSlots = useMemo(() => ({ ...assignedBySlot, ...previewBySlot }), [assignedBySlot, previewBySlot]);
  const [lightColorId, setLightColorId] = useState<string>('warm_amber');
  const [projectedSlots, setProjectedSlots] = useState<ProjectedSlot[]>([]);
  const [viewIndex, setViewIndex] = useState(0);

  const [showDressModal, setShowDressModal] = useState(false);
  const [charEditorTab, setCharEditorTab] = useState<'none' | 'character' | 'outfits' | 'preview'>('outfits');
  const [activeOutfitSlot, setActiveOutfitSlot] = useState<'shirt' | 'pant' | 'shoes' | null>('shirt');
  const [outfitPlaceholders, setOutfitPlaceholders] = useState<{ shirt: string; pant: string; shoes: string }>({
    shirt: 'Default',
    pant: 'Default',
    shoes: 'Default',
  });
  const [activeExtAnim, setActiveExtAnim] = useState<'none' | ExternalAnimId>('BreathingIdle');
  const [loadingExtAnim, setLoadingExtAnim] = useState<ExternalAnimId | null>(null);
  const [dress, setDress] = useState<CharacterDressState>(() => {
    try {
      const saved = localStorage.getItem('rvstrangers_character_dress');
      return saved ? { ...DEFAULT_DRESS, ...JSON.parse(saved) } : DEFAULT_DRESS;
    } catch {
      return DEFAULT_DRESS;
    }
  });

  const inputStateRef = useRef({
    moveForward: 0,
    moveStrafe: 0,
    lookYaw: 0,
    lookPitch: 0,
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
    wallMaterials: SurfaceMaterialEntry[];
    curtainMaterials: SurfaceMaterialEntry[];
    matMaterials: SurfaceMaterialEntry[];
    fireMaterials: THREE.MeshStandardMaterial[];
    fireMeshes: THREE.Mesh[];
    defaultPendantMeshes: THREE.Object3D[];
    defaultTableMeshes: THREE.Object3D[];
    chairFrameMaterials: THREE.MeshStandardMaterial[];
    chairCushionMaterials: THREE.MeshStandardMaterial[];
    tableChairs: THREE.Object3D[];
    windowMesh: THREE.Mesh | null;
    defaultWindowMap: THREE.Texture | null;
    defaultWindowEmissiveMap: THREE.Texture | null;
    customEnvMap: THREE.Texture | null;
    slotMarkersGroup: THREE.Group;
    slotMeshes: THREE.Mesh[];
    placedGroup: THREE.Group;
    alexGroup: THREE.Group | null;
    alexMixer: THREE.AnimationMixer | null;
    alexActions: Record<string, THREE.AnimationAction>;
    alexFaceMeshes: THREE.Mesh[];
    alexTopMats: THREE.MeshStandardMaterial[];
    alexBottomMats: THREE.MeshStandardMaterial[];
    roomBounds: {
      center: THREE.Vector3;
      size: THREE.Vector3;
      min: THREE.Vector3;
      max: THREE.Vector3;
      matTopY: number;
      tableCenter: THREE.Vector3;
      tableHalfExtents: { x: number; z: number };
      defaultTableHalfExtents: { x: number; z: number };
      chairMetrics: { frontDepth: number; backDepth: number; centerZ: number };
      activeChairFrontDepth: number;
      activeChairBackDepth: number;
      activeChairBaseSeatY: number;
    } | null;
    camState: {
      yaw: number;
      pitch: number;
      targetYaw: number;
      targetPitch: number;
      targetPos: THREE.Vector3 | null;
    };
    defaultCamPos: THREE.Vector3;
    defaultYaw: number;
    defaultPitch: number;
  } | null>(null);

  const slotsMetaRef = useRef<SlotMeta[]>([]);
  slotsMetaRef.current = slotsMeta;
  const activeCategoryRef = useRef<SlotCategory>('all_options');
  activeCategoryRef.current = activeCategory;

  const filteredSlots = useMemo(() => {
    if (activeCategory === 'all_options') return slotsMeta;
    return slotsMeta.filter((s) => s.category === activeCategory);
  }, [slotsMeta, activeCategory]);

  const occupiedCount = useMemo(
    () => Object.keys(assignedBySlot).length,
    [assignedBySlot]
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

    const camera = new THREE.PerspectiveCamera(isPortrait ? 68 : 56, width / height, 0.05, 80);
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
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnvRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    renderer.toneMappingExposure = initial.exposure;
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(initial.ambientColor, initial.ambientIntensity);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(initial.hemiSky, initial.hemiGround, initial.hemiIntensity);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(initial.sunColor, initial.sunIntensity);
    sun.position.set(3, 6, 4);
    scene.add(sun);

    const ceilingLight = new THREE.PointLight(initial.ceilingColor, initial.ceilingIntensity, 16, 1.4);
    ceilingLight.position.set(0, 2.5, 0);
    scene.add(ceilingLight);

    const accentLight = new THREE.PointLight(initial.accentColor, initial.accentIntensity, 12, 1.6);
    accentLight.position.set(-1.5, 1.4, -1.2);
    scene.add(accentLight);

    const downlightMaterials: THREE.MeshStandardMaterial[] = [];
    const wallMaterials: SurfaceMaterialEntry[] = [];
    const curtainMaterials: SurfaceMaterialEntry[] = [];
    const matMaterials: SurfaceMaterialEntry[] = [];
    const fireMaterials: THREE.MeshStandardMaterial[] = [];
    const fireMeshes: THREE.Mesh[] = [];
    const defaultPendantMeshes: THREE.Object3D[] = [];
    const defaultTableMeshes: THREE.Object3D[] = [];
    const chairFrameMaterials: THREE.MeshStandardMaterial[] = [];
    const chairCushionMaterials: THREE.MeshStandardMaterial[] = [];
    const tableChairs: THREE.Object3D[] = [];
    const slotMarkersGroup = new THREE.Group();
    scene.add(slotMarkersGroup);
    const placedGroup = new THREE.Group();
    scene.add(placedGroup);
    const slotMeshes: THREE.Mesh[] = [];

    const camState = { yaw: 0, pitch: -0.04, targetYaw: 0, targetPitch: -0.04, targetPos: null as THREE.Vector3 | null };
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
      wallMaterials,
      curtainMaterials,
      matMaterials,
      fireMaterials,
      fireMeshes,
      defaultPendantMeshes,
      defaultTableMeshes,
      chairFrameMaterials,
      chairCushionMaterials,
      tableChairs,
      windowMesh: null,
      defaultWindowMap: null,
      defaultWindowEmissiveMap: null,
      customEnvMap: roomEnvRT.texture,
      slotMarkersGroup,
      slotMeshes,
      placedGroup,
      alexGroup: null,
      alexMixer: null,
      alexActions: {},
      alexFaceMeshes: [],
      alexTopMats: [],
      alexBottomMats: [],
      roomBounds: null,
      camState,
      defaultCamPos,
      defaultYaw,
      defaultPitch,
    };

    const loader = new GLTFLoader();
    let isDisposed = false;

    const ringGeo = new THREE.RingGeometry(0.16, 0.22, 28);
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

        const centerMatObj = room.getObjectByName('Center_Mat') || room.getObjectByName('Floor');
        const matTopY = centerMatObj
          ? new THREE.Box3().setFromObject(centerMatObj).max.y
          : box.min.y + 0.174;

        const tableTopObj = room.getObjectByName('Center_Table_Top');
        const tableSlotObj = room.getObjectByName('SLOT_center_desk_01') || tableTopObj;
        const tableTopBox = tableTopObj ? new THREE.Box3().setFromObject(tableTopObj) : null;
        const tableTopSize = tableTopBox ? tableTopBox.getSize(new THREE.Vector3()) : new THREE.Vector3(1.44, 0.05, 1.44);
        const tableCenter = tableSlotObj
          ? new THREE.Box3().setFromObject(tableSlotObj).getCenter(new THREE.Vector3())
          : new THREE.Vector3(center.x, matTopY, center.z);
        const tableHalfExtents = { x: tableTopSize.x / 2, z: tableTopSize.z / 2 };
        const defaultChairMetrics = { frontDepth: 0.22, backDepth: 0.22, centerZ: 0 };

        if (sceneRefs.current) {
          sceneRefs.current.roomBounds = {
            center: center.clone(),
            size: size.clone(),
            min: box.min.clone(),
            max: box.max.clone(),
            matTopY,
            tableCenter: tableCenter.clone(),
            tableHalfExtents,
            defaultTableHalfExtents: { ...tableHalfExtents },
            chairMetrics: defaultChairMetrics,
            activeChairFrontDepth: defaultChairMetrics.frontDepth,
            activeChairBackDepth: defaultChairMetrics.backDepth,
            activeChairBaseSeatY: 0.49,
          };
        }

        ceilingLight.position.set(center.x, box.max.y - size.y * 0.14, center.z);
        ceilingLight.distance = maxSpan * 2.5;
        accentLight.position.set(center.x - size.x * 0.25, box.min.y + size.y * 0.48, center.z - size.z * 0.25);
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
              variantGroup: info.variantGroup,
              emoji: info.emoji,
              worldPos: worldPos.clone(),
              worldQuat: worldQuat.clone(),
              anchorType: info.anchorType,
            });

            const marker = new THREE.Mesh(ringGeo, ringMat.clone());
            marker.position.copy(worldPos);
            if (info.anchorType === 'floor') {
              marker.position.y += 0.025;
              marker.rotation.x = -Math.PI / 2;
            } else if (info.anchorType === 'ceiling') {
              marker.position.y -= 0.03;
              marker.rotation.x = Math.PI / 2;
            } else {
              // Wall slot: offset slightly inward along normal
              const inward = new THREE.Vector3(0, 0, 0.03).applyQuaternion(worldQuat);
              marker.position.add(inward);
              marker.quaternion.copy(worldQuat);
            }
            marker.userData.slotName = child.name;
            slotMarkersGroup.add(marker);
            slotMeshes.push(marker);
          }

          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const nameLower = mesh.name.toLowerCase();
            const mats = mesh.material ? (Array.isArray(mesh.material) ? mesh.material : [mesh.material]) : [];
            const registerSurface = (list: SurfaceMaterialEntry[], m: THREE.Material) => {
              if (m instanceof THREE.MeshStandardMaterial && !list.some((e) => e.mat === m)) {
                list.push({
                  mat: m,
                  defaultHex: m.color.getHex(),
                  defaultMap: m.map ?? null,
                  neutralMap: null,
                });
              }
            };
            if (nameLower.startsWith('wall_')) {
              mats.forEach((m) => registerSurface(wallMaterials, m));
            }
            if (nameLower.startsWith('curtain_')) {
              mats.forEach((m) => registerSurface(curtainMaterials, m));
            }
            if (nameLower === 'center_mat' || mesh.parent?.name.toLowerCase() === 'center_mat') {
              mats.forEach((m) => registerSurface(matMaterials, m));
            }
            if (nameLower.includes('fireplace_flame')) {
              fireMeshes.push(mesh);
              mats.forEach((m) => {
                if (m instanceof THREE.MeshStandardMaterial && !fireMaterials.includes(m)) {
                  fireMaterials.push(m);
                }
              });
            }
            if (nameLower.startsWith('ceiling_pendant_')) {
              defaultPendantMeshes.push(mesh);
            }
            if (nameLower.startsWith('center_table_')) {
              defaultTableMeshes.push(mesh);
            }
            if (nameLower === 'window_view' && sceneRefs.current) {
              sceneRefs.current.windowMesh = mesh;
              const firstMat = mats[0];
              if (firstMat instanceof THREE.MeshStandardMaterial) {
                sceneRefs.current.defaultWindowMap = firstMat.map ?? null;
                sceneRefs.current.defaultWindowEmissiveMap = firstMat.emissiveMap ?? null;
              }
            }
            const isLightFixture =
              nameLower.includes('downlight') ||
              nameLower.includes('coveled') ||
              nameLower.includes('pendant_bulb');

            if (isLightFixture) {
              mats.forEach((m) => {
                if (m instanceof THREE.MeshStandardMaterial) {
                  m.emissive = new THREE.Color(initial.emissiveColor);
                  m.emissiveIntensity = initial.emissiveIntensity;
                  m.needsUpdate = true;
                  if (!downlightMaterials.includes(m)) {
                    downlightMaterials.push(m);
                  }
                }
              });
            }
          }
        });

        // Add synthetic slots for built-in changeable room features
        const addSyntheticSlot = (
          slotName: string,
          targetObjName: string | null,
          fallbackPos: THREE.Vector3,
          fallbackQuat: THREE.Quaternion = new THREE.Quaternion()
        ) => {
          const obj = targetObjName ? room.getObjectByName(targetObjName) : null;
          const pos = obj ? new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()) : fallbackPos.clone();
          const info = classifySlot(slotName);
          collectedSlots.push({
            name: slotName,
            label: info.label,
            category: info.category,
            variantGroup: info.variantGroup,
            emoji: info.emoji,
            worldPos: pos.clone(),
            worldQuat: fallbackQuat.clone(),
            anchorType: info.anchorType,
          });
          const marker = new THREE.Mesh(ringGeo, ringMat.clone());
          marker.position.copy(pos);
          if (info.anchorType === 'floor') {
            marker.position.y = matTopY + 0.025;
            marker.rotation.x = -Math.PI / 2;
          } else if (info.anchorType === 'ceiling') {
            marker.position.y -= 0.03;
            marker.rotation.x = Math.PI / 2;
          } else {
            marker.quaternion.copy(fallbackQuat);
          }
          marker.userData.slotName = slotName;
          slotMarkersGroup.add(marker);
          slotMeshes.push(marker);
        };

        addSyntheticSlot('SLOT_curtains', 'Curtain_Left', new THREE.Vector3(center.x - 1.2, matTopY + 1.5, center.z - 2.0));
        addSyntheticSlot('SLOT_fireplace', 'Fireplace_Flame', new THREE.Vector3(center.x + 2.0, matTopY + 0.5, center.z));
        addSyntheticSlot('SLOT_window_view', 'Window_View', new THREE.Vector3(center.x, matTopY + 1.5, center.z - 2.2));
        addSyntheticSlot(
          'SLOT_walls',
          null,
          new THREE.Vector3(box.max.x - 0.08, matTopY + 1.45, center.z),
          new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -Math.PI / 2, 0))
        );
        addSyntheticSlot(
          'SLOT_table_chairs',
          null,
          new THREE.Vector3(tableCenter.x + tableHalfExtents.x + 0.58, matTopY, tableCenter.z)
        );
        const matBox = centerMatObj ? new THREE.Box3().setFromObject(centerMatObj) : null;
        const matMarkerPos = matBox
          ? new THREE.Vector3(
              tableCenter.x + (matBox.max.x - tableCenter.x) * 0.62,
              matTopY,
              tableCenter.z + (matBox.max.z - tableCenter.z) * 0.58
            )
          : new THREE.Vector3(tableCenter.x + 1.15, matTopY, tableCenter.z + 1.05);
        addSyntheticSlot('SLOT_center_mat', null, matMarkerPos);

        setSlotsMeta(collectedSlots);

        defaultCamPos.set(center.x, box.min.y + 1.48, box.max.z - size.z * 0.14);
        camera.position.copy(defaultCamPos);
        camState.yaw = defaultYaw;
        camState.pitch = defaultPitch;
        camState.targetYaw = defaultYaw;
        camState.targetPitch = defaultPitch;
        camera.rotation.set(camState.pitch, camState.yaw, 0, 'YXZ');

        // Place 4 chairs equally around the center table using dynamic table + chair bounds
        loader.load(
          `${baseUrl}3D/models/chair.glb?v=1`,
          (chairGltf) => {
            if (isDisposed || !sceneRefs.current?.roomBounds) return;
            const chairBox = new THREE.Box3().setFromObject(chairGltf.scene);
            const chairMetrics = {
              frontDepth: Math.max(0.15, chairBox.max.z),
              backDepth: Math.max(0.15, -chairBox.min.z),
              centerZ: (chairBox.min.z + chairBox.max.z) / 2,
            };
            sceneRefs.current.roomBounds.chairMetrics = chairMetrics;
            sceneRefs.current.roomBounds.activeChairFrontDepth = chairMetrics.frontDepth;
            sceneRefs.current.roomBounds.activeChairBackDepth = chairMetrics.backDepth;
            sceneRefs.current.roomBounds.activeChairBaseSeatY = 0.49;

            // Clearance between table edge and chair front edge so knees & feet never clip table
            const distZ = tableHalfExtents.z + chairMetrics.frontDepth + TABLE_KNEE_CLEARANCE;
            const distX = tableHalfExtents.x + chairMetrics.frontDepth + TABLE_KNEE_CLEARANCE;

            const chairSpots: { dx: number; dz: number; rotY: number }[] = [
              { dx: 0, dz: -distZ, rotY: 0 },
              { dx: distX, dz: 0, rotY: -Math.PI / 2 },
              { dx: 0, dz: distZ, rotY: Math.PI },
              { dx: -distX, dz: 0, rotY: Math.PI / 2 },
            ];
            chairSpots.forEach((spot, idx) => {
              const chair = chairGltf.scene.clone(true);
              chair.name = `Table_Chair_0${idx + 1}`;
              chair.visible = false; // Visibility controlled cleanly by effectiveSlots
              chair.position.set(tableCenter.x + spot.dx, matTopY, tableCenter.z + spot.dz);
              chair.rotation.y = spot.rotY;
              tableChairs.push(chair);
              chair.traverse((c) => {
                if ((c as THREE.Mesh).isMesh) {
                  const cm = c as THREE.Mesh;
                  const cMats = Array.isArray(cm.material) ? cm.material : [cm.material];
                  cMats.forEach((m) => {
                    if (m instanceof THREE.MeshStandardMaterial) {
                      if (cm.name.toLowerCase().includes('cushion')) {
                        if (!chairCushionMaterials.includes(m)) chairCushionMaterials.push(m);
                      } else if (!chairFrameMaterials.includes(m)) {
                        chairFrameMaterials.push(m);
                      }
                    }
                  });
                }
              });
              scene.add(chair);
            });

            setModelLoadTick((t) => t + 1);
            setRoomBaseReady(true);
          },
          undefined,
          (e) => {
            console.warn('Could not load chair.glb:', e);
            setRoomBaseReady(true);
          }
        );

        // Load active character into the room and start Breathing Idle when Room Editor is open
        loader.load(
          `${baseUrl}3D/characters/${dress.characterId}.glb?v=9`,
          (charGltf) => {
            if (isDisposed || !sceneRefs.current) return;
            const charModel = charGltf.scene;
            const initZ = sceneRefs.current.roomBounds
              ? getCharacterZForAnim(sceneRefs.current.roomBounds, 'BreathingIdle')
              : tableCenter.z - 1.05;
            charModel.position.set(tableCenter.x, matTopY, initZ);
            charModel.rotation.y = 0;
            scene.add(charModel);

            const mixer = new THREE.AnimationMixer(charModel);
            const actions: Record<string, THREE.AnimationAction> = {};
            const faceMeshes: THREE.Mesh[] = [];
            const topMats: THREE.MeshStandardMaterial[] = [];
            const bottomMats: THREE.MeshStandardMaterial[] = [];

            charModel.traverse((node) => {
              if ((node as THREE.Mesh).isMesh) {
                const m = node as THREE.Mesh;
                m.frustumCulled = false;
                if (m.morphTargetDictionary && m.morphTargetInfluences) {
                  faceMeshes.push(m);
                }
                const mats = Array.isArray(m.material) ? m.material : [m.material];
                mats.forEach((mat) => {
                  if (mat instanceof THREE.MeshStandardMaterial) {
                    const mn = mat.name.toLowerCase();
                    if (mn.includes('tops')) topMats.push(mat);
                    if (mn.includes('bottoms')) bottomMats.push(mat);
                    if (mat.transparent) {
                      mat.depthWrite = false;
                      mat.alphaTest = 0.05;
                    }
                  }
                });
              }
            });

            topMats.forEach((m) => m.color.set(dress.topColor));
            bottomMats.forEach((m) => m.color.set(dress.bottomColor));
            faceMeshes.forEach((mesh) => {
              const dict = mesh.morphTargetDictionary;
              const infl = mesh.morphTargetInfluences;
              if (!dict || !infl) return;
              Object.keys(dict).forEach((k) => {
                infl[dict[k]] = k === dress.expression ? 1.0 : 0.0;
              });
            });

            sceneRefs.current.alexGroup = charModel;
            sceneRefs.current.alexMixer = mixer;
            sceneRefs.current.alexActions = actions;
            sceneRefs.current.alexFaceMeshes = faceMeshes;
            sceneRefs.current.alexTopMats = topMats;
            sceneRefs.current.alexBottomMats = bottomMats;

            loader.load(`${baseUrl}3D/animations/breathing_idle.glb?v=4`, (animGltf) => {
              if (isDisposed || !sceneRefs.current?.alexMixer || !sceneRefs.current.alexGroup || animGltf.animations.length === 0) return;
              playGroundedExternalAnimation(
                'BreathingIdle',
                sceneRefs.current.alexGroup,
                sceneRefs.current.alexMixer,
                sceneRefs.current.alexActions,
                matTopY,
                animGltf.animations
              );
              setCharReady(true);
            }, undefined, () => setCharReady(true));
          },
          undefined,
          (e) => {
            console.warn(`Could not load ${dress.characterId}.glb:`, e);
            setCharReady(true);
          }
        );
      },
      undefined,
      (err) => {
        if (isDisposed) return;
        console.error('Failed to load default_room.glb:', err);
        setLoadError('Could not load 3D room.');
        setIsLoading(false);
      }
    );

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let isDraggingLook = false;
    let pointerDownPos = { x: 0, y: 0 };
    let prevPointer = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      isDraggingLook = true;
      camState.targetPos = null;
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
    const offsetVec = new THREE.Vector3();
    const forwardVec = new THREE.Vector3();
    const rightVec = new THREE.Vector3();

    const animate = (now: number) => {
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const inp = inputStateRef.current;

      if (inp.lookYaw !== 0) {
        camState.targetPos = null;
        camState.targetYaw += inp.lookYaw * 1.55 * dt;
      }
      if (inp.lookPitch !== 0) {
        camState.targetPos = null;
        camState.targetPitch = Math.max(-0.85, Math.min(0.75, camState.targetPitch + inp.lookPitch * 1.25 * dt));
      }

      // Smooth pan to targetPos when a slot is clicked in Room Editor
      if (camState.targetPos) {
        camera.position.lerp(camState.targetPos, Math.min(1, dt * 6));
        if (camera.position.distanceTo(camState.targetPos) < 0.02) {
          camState.targetPos = null;
        }
      }

      const rotLerp = Math.min(1, dt * 10);
      camState.yaw += (camState.targetYaw - camState.yaw) * rotLerp;
      camState.pitch += (camState.targetPitch - camState.pitch) * rotLerp;
      camera.rotation.set(camState.pitch, camState.yaw, 0, 'YXZ');

      const bounds = sceneRefs.current?.roomBounds;
      if ((inp.moveForward !== 0 || inp.moveStrafe !== 0) && bounds) {
        camState.targetPos = null;
        const walkSpeed = 2.6;
        forwardVec.set(-Math.sin(camState.yaw), 0, -Math.cos(camState.yaw));
        rightVec.set(Math.cos(camState.yaw), 0, -Math.sin(camState.yaw));

        camera.position.addScaledVector(forwardVec, inp.moveForward * walkSpeed * dt);
        camera.position.addScaledVector(rightVec, inp.moveStrafe * walkSpeed * dt);

        camera.position.x = Math.max(bounds.min.x + 0.55, Math.min(bounds.max.x - 0.55, camera.position.x));
        camera.position.z = Math.max(bounds.min.z + 0.55, Math.min(bounds.max.z - 0.55, camera.position.z));
      }

      if (sceneRefs.current?.alexMixer) {
        sceneRefs.current.alexMixer.update(dt);
      }

      // Layer Live Mode face expressions & head rotation on top of current animation
      if (liveFaceRef.current.active && sceneRefs.current?.alexGroup) {
        const lf = liveFaceRef.current.state;
        sceneRefs.current.alexFaceMeshes.forEach((mesh) => {
          const dict = mesh.morphTargetDictionary;
          const inf = mesh.morphTargetInfluences;
          if (!dict || !inf) return;
          Object.keys(dict).forEach((k) => {
            inf[dict[k]] = lf.morphs[k] ?? 0;
          });
        });
        const headBone = sceneRefs.current.alexGroup.getObjectByName('J_Bip_C_Head');
        if (headBone) {
          const qHead = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(lf.pitch * 0.7, lf.yaw * 0.7, lf.roll * 0.7, 'YXZ')
          );
          headBone.quaternion.multiply(qHead);
        }
        const neckBone = sceneRefs.current.alexGroup.getObjectByName('J_Bip_C_Neck');
        if (neckBone) {
          const qNeck = new THREE.Quaternion().setFromEuler(
            new THREE.Euler(lf.pitch * 0.3, lf.yaw * 0.3, lf.roll * 0.3, 'YXZ')
          );
          neckBone.quaternion.multiply(qNeck);
        }
        const qEye = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(lf.eyePitch, lf.eyeYaw, 0, 'YXZ')
        );
        const lEye = sceneRefs.current.alexGroup.getObjectByName('J_Adj_L_FaceEye');
        if (lEye) {
          if (!lEye.userData.restQuat) lEye.userData.restQuat = lEye.quaternion.clone();
          lEye.quaternion.copy(lEye.userData.restQuat as THREE.Quaternion).multiply(qEye);
        }
        const rEye = sceneRefs.current.alexGroup.getObjectByName('J_Adj_R_FaceEye');
        if (rEye) {
          if (!rEye.userData.restQuat) rEye.userData.restQuat = rEye.quaternion.clone();
          rEye.quaternion.copy(rEye.userData.restQuat as THREE.Quaternion).multiply(qEye);
        }
      }

      renderer.render(scene, camera);

      // Project all visible slot '+' buttons outward from their surface normal
      frameTick++;
      if (frameTick % 2 === 0 && slotsMetaRef.current.length > 0) {
        const w = renderer.domElement.clientWidth;
        const h = renderer.domElement.clientHeight;
        const cat = activeCategoryRef.current;
        const nextProjected: ProjectedSlot[] = slotsMetaRef.current
          .filter((s) => cat === 'all_options' || s.category === cat)
          .map((s) => {
            tmpVec.copy(s.worldPos);
            if (s.anchorType === 'floor') {
              tmpVec.y += 0.36; // Project UP from floor/table/cupboard/shelf
            } else if (s.anchorType === 'ceiling') {
              tmpVec.y -= 0.42; // Project DOWN from roof/ceiling
            } else {
              // Project INWARD from wall surface (left from right wall, right from left wall, etc.)
              offsetVec.set(0, 0, 0.36).applyQuaternion(s.worldQuat);
              tmpVec.add(offsetVec);
            }
            tmpVec.project(camera);
            const inFront = tmpVec.z < 1 && tmpVec.z > -1;
            const x = (tmpVec.x * 0.5 + 0.5) * w;
            const y = (-tmpVec.y * 0.5 + 0.5) * h;
            const insideBounds = x > 28 && x < w - 28 && y > 72 && y < h - 105;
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
      roomEnvRT.dispose();
      pmremGenerator.dispose();
      renderer.dispose();
      if (thumbRendererRef.current) {
        thumbRendererRef.current.dispose();
        thumbRendererRef.current = null;
      }
      sceneRefs.current = null;
    };
  }, []);

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.slotMarkersGroup.visible = showSlotRings && !showDressModal && !selectedSlot;
    refs.slotMeshes.forEach((m) => {
      const slotName = m.userData.slotName as string;
      const meta = slotsMeta.find((s) => s.name === slotName);
      const matchesCat =
        activeCategory === 'all_options' || meta?.category === activeCategory;
      m.visible = matchesCat;
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.color.setHex(slotName === selectedSlot ? 0x38e1ff : 0xa855f7);
    });
  }, [showSlotRings, showDressModal, selectedSlot, activeCategory, slotsMeta]);

  const createWindowViewTexture = (viewId: string): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, 512);
      if (viewId === 'sunset_beach') {
        grad.addColorStop(0, '#3b1d60');
        grad.addColorStop(0.55, '#fb7185');
        grad.addColorStop(0.72, '#fbbf24');
        grad.addColorStop(0.73, '#0284c7');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(256, 330, 52, 0, Math.PI * 2);
        ctx.fill();
      } else if (viewId === 'city_night') {
        grad.addColorStop(0, '#090d1f');
        grad.addColorStop(0.7, '#1e1b4b');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 14; i++) {
          const bw = 28 + ((i * 19) % 30);
          const bh = 120 + ((i * 47) % 190);
          const bx = i * 38;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(bx, 512 - bh, bw, bh);
          ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f472b6';
          for (let wy = 512 - bh + 14; wy < 490; wy += 22) {
            ctx.fillRect(bx + 6, wy, 6, 8);
            ctx.fillRect(bx + bw - 12, wy, 6, 8);
          }
        }
      } else if (viewId === 'snowy_alps') {
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(0.65, '#bae6fd');
        grad.addColorStop(1, '#f8fafc');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.moveTo(0, 420);
        ctx.lineTo(140, 210);
        ctx.lineTo(280, 390);
        ctx.lineTo(400, 180);
        ctx.lineTo(512, 400);
        ctx.lineTo(512, 512);
        ctx.lineTo(0, 512);
        ctx.closePath();
        ctx.fill();
      } else {
        grad.addColorStop(0, '#090314');
        grad.addColorStop(0.5, '#3b0764');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 512, 512);
        ctx.fillStyle = '#ffffff';
        for (let s = 0; s < 90; s++) {
          const sx = (s * 73) % 512;
          const sy = (s * 137) % 512;
          ctx.fillRect(sx, sy, (s % 3) + 1, (s % 3) + 1);
        }
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.flipY = false;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    while (refs.placedGroup.children.length > 0) {
      refs.placedGroup.remove(refs.placedGroup.children[0]);
    }

    // Apply light color
    const lc = LIGHT_COLOR_OPTIONS.find((l) => l.id === lightColorId) ?? LIGHT_COLOR_OPTIONS[0];
    refs.ceilingLight.color.setHex(lc.color);
    refs.accentLight.color.setHex(lc.color);
    refs.downlightMaterials.forEach((m) => {
      m.emissive.setHex(lc.color);
      m.needsUpdate = true;
    });

    // Apply built-in feature customizations (including live previews)
    const wallVar = SLOT_VARIANTS.walls_color.find((v) => v.id === effectiveSlots.SLOT_walls);
    if (wallVar) {
      applySurfaceVariant(refs.wallMaterials, wallVar.id === 'default_plaster', wallVar.color);
    }

    const matVar = SLOT_VARIANTS.center_mat.find((v) => v.id === effectiveSlots.SLOT_center_mat);
    if (matVar) {
      applySurfaceVariant(refs.matMaterials, matVar.id === 'default_mat', matVar.color);
    }

    const curtainId = effectiveSlots.SLOT_curtains || 'default_charcoal';
    const curtainVariants = [
      ...(dbRoomItemsBySlot.SLOT_curtains || []),
      ...SLOT_VARIANTS.curtains,
    ];
    const curtainVar = curtainVariants.find((v) => v.id === curtainId);
    if (curtainId === 'default_charcoal') {
      applySurfaceVariant(refs.curtainMaterials, true, 0xffffff);
    } else if (curtainVar?.assetUrl) {
      const fullUrl = curtainVar.assetUrl.startsWith('http')
        ? curtainVar.assetUrl
        : `${API_BASE_URL}${curtainVar.assetUrl}`;
      const cachedTex = windowTexCacheRef.current.get(fullUrl);
      if (cachedTex) {
        refs.curtainMaterials.forEach((entry) => {
          const tex = cachedTex.clone();
          if (entry.defaultMap) {
            tex.wrapS = entry.defaultMap.wrapS;
            tex.wrapT = entry.defaultMap.wrapT;
            tex.repeat.copy(entry.defaultMap.repeat);
            tex.flipY = entry.defaultMap.flipY;
          }
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.needsUpdate = true;
          entry.mat.map = tex;
          entry.mat.color.setHex(0xffffff);
          entry.mat.needsUpdate = true;
        });
      } else if (!loadingModelUrlsRef.current.has(fullUrl)) {
        loadingModelUrlsRef.current.add(fullUrl);
        const texLoader = new THREE.TextureLoader();
        texLoader.setCrossOrigin('anonymous');
        texLoader.load(
          fullUrl,
          (tex) => {
            loadingModelUrlsRef.current.delete(fullUrl);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.needsUpdate = true;
            windowTexCacheRef.current.set(fullUrl, tex);
            setModelLoadTick((t) => t + 1);
          },
          undefined,
          () => {
            loadingModelUrlsRef.current.delete(fullUrl);
          }
        );
      }
    } else if (curtainVar) {
      applySurfaceVariant(refs.curtainMaterials, false, curtainVar.color);
    }

    const fireId = effectiveSlots.SLOT_fireplace || 'default_fire';
    const fireVar = SLOT_VARIANTS.fireplace.find((v) => v.id === fireId);
    refs.fireMeshes.forEach((m) => {
      m.visible = fireId !== 'off';
    });
    if (fireVar && fireId !== 'off') {
      refs.fireMaterials.forEach((m) => {
        m.color.setHex(fireVar.color);
        m.emissive.setHex(fireVar.accent ?? fireVar.color);
        m.needsUpdate = true;
      });
    }

    const chairVariants = [
      ...(dbRoomItemsBySlot.SLOT_table_chairs || []),
      ...SLOT_VARIANTS.table_chairs,
    ];
    const chairVar = chairVariants.find((v) => v.id === effectiveSlots.SLOT_table_chairs);
    let customChairTemplate: THREE.Object3D | null = null;
    if (chairVar?.assetUrl) {
      const fullUrl = chairVar.assetUrl.startsWith('http')
        ? chairVar.assetUrl
        : `${API_BASE_URL}${chairVar.assetUrl}`;
      const cached = roomModelCacheRef.current.get(fullUrl);
      if (cached) {
        customChairTemplate = cached;
      } else if (!loadingModelUrlsRef.current.has(fullUrl)) {
        loadingModelUrlsRef.current.add(fullUrl);
        new GLTFLoader().load(
          fullUrl,
          (gltf) => {
            loadingModelUrlsRef.current.delete(fullUrl);
            roomModelCacheRef.current.set(fullUrl, gltf.scene);
            setModelLoadTick((t) => t + 1);
          },
          undefined,
          () => {
            loadingModelUrlsRef.current.delete(fullUrl);
            showToast(`Could not load ${chairVar.label}`);
          }
        );
      }
    } else if (chairVar) {
      refs.chairFrameMaterials.forEach((m) => m.color.setHex(chairVar.color));
      if (chairVar.accent !== undefined) {
        refs.chairCushionMaterials.forEach((m) => m.color.setHex(chairVar.accent!));
      }
    }

    const viewId = effectiveSlots.SLOT_window_view || 'default_garden';
    if (refs.windowMesh) {
      const wMat = Array.isArray(refs.windowMesh.material) ? refs.windowMesh.material[0] : refs.windowMesh.material;
      if (wMat instanceof THREE.MeshStandardMaterial) {
        if (viewId === 'default_garden') {
          wMat.map = refs.defaultWindowMap;
          wMat.emissiveMap = refs.defaultWindowEmissiveMap ?? refs.defaultWindowMap;
          wMat.needsUpdate = true;
        } else {
          const windowVariants = [
            ...(dbRoomItemsBySlot.SLOT_window_view || []),
            ...SLOT_VARIANTS.window_view,
          ];
          const viewVar = windowVariants.find((v) => v.id === viewId);
          if (viewVar?.assetUrl) {
            const fullUrl = viewVar.assetUrl.startsWith('http')
              ? viewVar.assetUrl
              : `${API_BASE_URL}${viewVar.assetUrl}`;
            const cachedTex = windowTexCacheRef.current.get(fullUrl);
            if (cachedTex) {
              wMat.map = cachedTex;
              wMat.emissiveMap = cachedTex;
              wMat.color.setHex(0xffffff);
              wMat.emissive.setHex(0xffffff);
              wMat.needsUpdate = true;
            } else if (!loadingModelUrlsRef.current.has(fullUrl)) {
              loadingModelUrlsRef.current.add(fullUrl);
              const texLoader = new THREE.TextureLoader();
              texLoader.setCrossOrigin('anonymous');
              texLoader.load(
                fullUrl,
                (tex) => {
                  loadingModelUrlsRef.current.delete(fullUrl);
                  tex.colorSpace = THREE.SRGBColorSpace;
                  if (refs.defaultWindowMap) {
                    tex.flipY = refs.defaultWindowMap.flipY;
                  }
                  tex.needsUpdate = true;
                  windowTexCacheRef.current.set(fullUrl, tex);
                  setModelLoadTick((t) => t + 1);
                },
                undefined,
                () => {
                  loadingModelUrlsRef.current.delete(fullUrl);
                }
              );
            }
          } else {
            const fallbackTex = createWindowViewTexture(viewId);
            wMat.map = fallbackTex;
            wMat.emissiveMap = fallbackTex;
            wMat.needsUpdate = true;
          }
        }
      }
    }

    // Show/hide default built-in pendant & card table when replaced
    const pendantId = effectiveSlots.SLOT_ceiling_light_01;
    refs.defaultPendantMeshes.forEach((o) => {
      o.visible = pendantId === 'default_pendant';
    });
    const tableId = effectiveSlots.SLOT_center_desk_01;
    refs.defaultTableMeshes.forEach((o) => {
      o.visible = tableId === 'default_oak';
    });

    const STRUCTURAL_ONLY = new Set([
      'SLOT_curtains',
      'SLOT_fireplace',
      'SLOT_window_view',
      'SLOT_walls',
      'SLOT_table_chairs',
      'SLOT_center_mat',
    ]);

    const placedBySlot: Record<string, THREE.Object3D> = {};
    slotsMeta.forEach((slot) => {
      if (STRUCTURAL_ONLY.has(slot.name)) return;
      const variantId = effectiveSlots[slot.name];
      if (!variantId) return;
      if (slot.name === 'SLOT_ceiling_light_01' && variantId === 'default_pendant') return;
      if (slot.name === 'SLOT_center_desk_01' && variantId === 'default_oak') return;
      const variants = [
        ...(SLOT_VARIANTS[slot.variantGroup] || []),
        ...(dbRoomItemsBySlot[slot.name] || []).filter(
          (dv) => !(SLOT_VARIANTS[slot.variantGroup] || []).some((sv) => sv.id === dv.id)
        ),
      ];
      const variant = variants.find((v) => v.id === variantId) || variants[0];
      if (!variant) return;

      let mesh: THREE.Object3D;
      if (variant.assetUrl) {
        const fullUrl = variant.assetUrl.startsWith('http')
          ? variant.assetUrl
          : `${API_BASE_URL}${variant.assetUrl}`;
        const cached = roomModelCacheRef.current.get(fullUrl);
        if (cached) {
          mesh = cached.clone(true);
          brightenCustomAsset(mesh, refs.customEnvMap);
        } else {
          if (!loadingModelUrlsRef.current.has(fullUrl)) {
            loadingModelUrlsRef.current.add(fullUrl);
            new GLTFLoader().load(
              fullUrl,
              (gltf) => {
                loadingModelUrlsRef.current.delete(fullUrl);
                roomModelCacheRef.current.set(fullUrl, gltf.scene);
                setModelLoadTick((t) => t + 1);
              },
              undefined,
              () => {
                loadingModelUrlsRef.current.delete(fullUrl);
                showToast(`Could not load ${variant.label}`);
              }
            );
          }
          mesh = createVariantMesh(slot, variant);
        }
      } else {
        mesh = createVariantMesh(slot, variant);
      }

      mesh.position.copy(slot.worldPos);
      mesh.quaternion.copy(slot.worldQuat);
      mesh.userData.isTableSlot = slot.name === 'SLOT_center_desk_01' || slot.name === 'SLOT_multi_table_01';
      refs.placedGroup.add(mesh);
      placedBySlot[slot.name] = mesh;
    });

    // Dynamically update tableHalfExtents, 4 chair positions, and character Z based on active table dimensions
    if (refs.roomBounds) {
      const b = refs.roomBounds;
      const activeTableMesh = placedBySlot['SLOT_center_desk_01'];
      if (activeTableMesh) {
        activeTableMesh.updateMatrixWorld(true);
        const tBox = new THREE.Box3().setFromObject(activeTableMesh);
        const tSize = tBox.getSize(new THREE.Vector3());
        b.tableHalfExtents = { x: tSize.x / 2, z: tSize.z / 2 };
      } else {
        b.tableHalfExtents = { ...b.defaultTableHalfExtents };
      }

      const useCustomChairs = Boolean(chairVar?.assetUrl && customChairTemplate);
      let activeChairFrontDepth = b.chairMetrics.frontDepth;
      let activeChairBackDepth = b.chairMetrics.backDepth;
      let activeChairBaseSeatY = 0.49;
      if (useCustomChairs && customChairTemplate) {
        const rawBox = new THREE.Box3().setFromObject(customChairTemplate);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const chairScale = rawSize.y > 0.01 && (rawSize.y > 1.35 || rawSize.y < 0.45) ? 0.88 / rawSize.y : 1;
        activeChairFrontDepth = Math.max(0.15, (rawSize.z * chairScale) / 2);
        activeChairBackDepth = activeChairFrontDepth;
        activeChairBaseSeatY = Math.max(0.32, rawSize.y * chairScale * 0.51);
      }
      b.activeChairFrontDepth = activeChairFrontDepth;
      b.activeChairBackDepth = activeChairBackDepth;
      b.activeChairBaseSeatY = activeChairBaseSeatY;

      const distX = b.tableHalfExtents.x + activeChairFrontDepth + TABLE_KNEE_CLEARANCE;
      const distZ = b.tableHalfExtents.z + activeChairFrontDepth + TABLE_KNEE_CLEARANCE;
      const offsets = [
        { dx: 0, dz: -distZ, rotY: 0 },
        { dx: distX, dz: 0, rotY: -Math.PI / 2 },
        { dx: 0, dz: distZ, rotY: Math.PI },
        { dx: -distX, dz: 0, rotY: Math.PI / 2 },
      ];
      refs.tableChairs.forEach((chair, idx) => {
        chair.visible = !useCustomChairs;
        const s = offsets[idx];
        if (!s) return;
        chair.position.set(b.tableCenter.x + s.dx, b.matTopY, b.tableCenter.z + s.dz);
        chair.rotation.y = s.rotY;
      });

      if (useCustomChairs && customChairTemplate) {
        const rawBox = new THREE.Box3().setFromObject(customChairTemplate);
        const rawSize = rawBox.getSize(new THREE.Vector3());
        const rawCenter = rawBox.getCenter(new THREE.Vector3());
        const chairScale = rawSize.y > 0.01 && (rawSize.y > 1.35 || rawSize.y < 0.45) ? 0.88 / rawSize.y : 1;
        offsets.forEach((s, idx) => {
          const wrapper = new THREE.Group();
          const clone = customChairTemplate!.clone(true);
          brightenCustomAsset(clone, refs.customEnvMap);
          clone.scale.setScalar(chairScale);
          clone.position.set(-rawCenter.x * chairScale, -rawBox.min.y * chairScale, -rawCenter.z * chairScale);
          wrapper.add(clone);
          wrapper.name = `Custom_Table_Chair_0${idx + 1}`;
          wrapper.userData.isCustomChair = true;
          wrapper.position.set(b.tableCenter.x + s.dx, b.matTopY, b.tableCenter.z + s.dz);
          wrapper.rotation.y = s.rotY;
          refs.placedGroup.add(wrapper);
        });
      }

      const chairSlotMeta = slotsMeta.find((s) => s.name === 'SLOT_table_chairs');
      if (chairSlotMeta) {
        chairSlotMeta.worldPos.set(b.tableCenter.x + distX, b.matTopY, b.tableCenter.z);
        const chairRing = refs.slotMeshes.find((m) => m.userData.slotName === 'SLOT_table_chairs');
        if (chairRing) {
          chairRing.position.set(b.tableCenter.x + distX, b.matTopY + 0.025, b.tableCenter.z);
        }
      }

      fitCharacterAndChairs(activeExtAnim);
    }
  }, [effectiveSlots, lightColorId, slotsMeta, activeExtAnim, dbRoomItemsBySlot, modelLoadTick]);

  // Fetch DB room items, owned items, and saved loadout from rvstrangers-room
  useEffect(() => {
    let cancelled = false;
    api.getRoomItems(token).then((res) => {
      if (cancelled || !res?.success) return;
      if (Array.isArray(res.ownedItemIds)) {
        setOwnedRoomItems(new Set(res.ownedItemIds));
      }
      if (Array.isArray(res.items)) {
        const grouped: Record<string, SlotVariant[]> = {};
        res.items.forEach((it: any) => {
          if (it.target_type !== 'ROOM_SLOT') return;
          const price =
            it.is_default === 1 || it.price_currency === 'NONE' || it.price_amount <= 0
              ? 'Free'
              : it.price_currency === 'DIAMONDS'
                ? `💎 ${it.price_amount}`
                : `🪙 ${it.price_amount}`;
          const v: SlotVariant = {
            id: it.id,
            label: it.name,
            emoji: '🃏',
            color: it.color_hex ? parseInt(String(it.color_hex).replace('#', ''), 16) : 0xc29568,
            price,
            priceCurrency: it.price_currency,
            priceAmount: it.price_amount,
            assetUrl: it.asset_url || undefined,
          };
          grouped[it.slot_key] = grouped[it.slot_key] || [];
          grouped[it.slot_key].push(v);
        });
        setDbRoomItemsBySlot(grouped);
      }
      if (res.loadout?.slots && typeof res.loadout.slots === 'object') {
        setAssignedBySlot((prev) => ({ ...prev, ...res.loadout.slots }));
      }
      if (res.loadout?.lightColorId) {
        setLightColorId(res.loadout.lightColorId);
      }
    }).finally(() => {
      if (!cancelled) setDbReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Reveal the room smoothly only after base room, DB loadout, character, and equipped R2 assets are ready
  useEffect(() => {
    if (!isLoading) return;
    if (roomBaseReady && charReady && dbReady && loadingModelUrlsRef.current.size === 0) {
      const raf = requestAnimationFrame(() => setIsLoading(false));
      return () => cancelAnimationFrame(raf);
    }
  }, [isLoading, roomBaseReady, charReady, dbReady, modelLoadTick, effectiveSlots]);

  useEffect(() => {
    const fallback = window.setTimeout(() => setIsLoading(false), 7000);
    return () => window.clearTimeout(fallback);
  }, []);

  useEffect(() => {
    if (isLoading) {
      setShowLoaderOverlay(true);
      return;
    }
    const timer = window.setTimeout(() => setShowLoaderOverlay(false), 520);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  // Hide the center table temporarily while inspecting Shoes in Edit Outfits
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    const hideTableForShoes = showDressModal && charEditorTab === 'outfits' && activeOutfitSlot === 'shoes';
    const isDefaultTable = effectiveSlots.SLOT_center_desk_01 === 'default_oak';
    refs.defaultTableMeshes.forEach((o) => {
      o.visible = !hideTableForShoes && isDefaultTable;
    });
    refs.placedGroup.children.forEach((child) => {
      if (child.userData.isTableSlot) {
        child.visible = !hideTableForShoes;
      }
    });
  }, [showDressModal, charEditorTab, activeOutfitSlot, effectiveSlots]);

  // Smoothly pan camera to look right at the clicked slot (except Window View -> keep default room view)
  const panCameraToSlot = (slot: SlotMeta) => {
    const refs = sceneRefs.current;
    if (!refs || !refs.roomBounds) return;
    if (slot.name === 'SLOT_window_view') {
      refs.camState.targetPos = refs.defaultCamPos.clone();
      refs.camState.targetYaw = refs.defaultYaw;
      refs.camState.targetPitch = refs.defaultPitch;
      setSelectedSlot(slot.name);
      return;
    }
    const b = refs.roomBounds;

    // Stand ~2.1m away and aim slightly below floor items so the 3D item sits in the open upper-center hero stage
    const dirToSlot = slot.worldPos.clone().sub(b.center);
    dirToSlot.y = 0;
    const standPos = new THREE.Vector3();
    if (dirToSlot.lengthSq() < 0.25) {
      // Center slot: stand toward front of room
      standPos.set(slot.worldPos.x, b.min.y + 1.56, slot.worldPos.z + 2.25);
    } else {
      dirToSlot.normalize();
      standPos.copy(slot.worldPos).addScaledVector(dirToSlot, -2.05);
      standPos.y = b.min.y + 1.52;
    }

    standPos.x = Math.max(b.min.x + 0.65, Math.min(b.max.x - 0.65, standPos.x));
    standPos.z = Math.max(b.min.z + 0.65, Math.min(b.max.z - 0.65, standPos.z));

    const lookTarget = slot.worldPos.clone();
    if (slot.anchorType === 'floor') {
      lookTarget.y -= 0.24;
    }
    const lookVec = lookTarget.sub(standPos);
    const horizDist = Math.max(0.1, Math.hypot(lookVec.x, lookVec.z));
    const targetYaw = Math.atan2(-lookVec.x, -lookVec.z);
    const targetPitch = Math.max(-0.85, Math.min(0.75, Math.atan2(lookVec.y, horizDist)));

    refs.camState.targetPos = standPos;
    refs.camState.targetYaw = targetYaw;
    refs.camState.targetPitch = targetPitch;
    setSelectedSlot(slot.name);
  };

  useEffect(() => {
    if (!selectedSlot) return;
    const meta = slotsMeta.find((s) => s.name === selectedSlot);
    if (meta) {
      panCameraToSlot(meta);
    }
  }, [selectedSlot]);

  const getSlotVariants = (slot: SlotMeta | undefined): SlotVariant[] => {
    if (!slot) return [];
    const base = SLOT_VARIANTS[slot.variantGroup] || [];
    const dbExtra = dbRoomItemsBySlot[slot.name] || [];
    const merged = base.map((bv) => dbExtra.find((dv) => dv.id === bv.id) || bv);
    dbExtra.forEach((dv) => {
      if (!merged.some((m) => m.id === dv.id)) merged.push(dv);
    });
    return merged;
  };

  const isVariantFreeOrOwned = (variant: SlotVariant | undefined) => {
    if (!variant) return false;
    if (!variant.price || variant.price === 'Free' || variant.priceAmount === 0) return true;
    return ownedRoomItems.has(variant.id);
  };

  const handleSelectOrPreviewVariant = (slot: SlotMeta, variantId: string) => {
    const variants = getSlotVariants(slot);
    const variant = variants.find((v) => v.id === variantId);
    if (!variant) return;

    if (isVariantFreeOrOwned(variant)) {
      setPreviewBySlot((prev) => {
        const next = { ...prev };
        delete next[slot.name];
        return next;
      });
      const nextSlots = { ...assignedBySlot, [slot.name]: variantId };
      setAssignedBySlot(nextSlots);
      showToast(`${slot.label}: ${variant.label}`);
      if (token && !isGuest) {
        api.saveRoomLoadout(nextSlots, lightColorId, token);
      }
      return;
    }

    // Paid & not owned yet -> preview live in 3D room first!
    setPreviewBySlot((prev) => ({ ...prev, [slot.name]: variantId }));
    showToast(`Previewing ${variant.label} (${variant.price})`);
  };

  const handleBuyPreviewedVariant = async (slot: SlotMeta, variant: SlotVariant) => {
    if (!variant.assetUrl) {
      showToast(`${variant.label} will be available in the Store soon!`);
      return;
    }
    if (!token || isGuest) {
      showToast('Sign in with Google to buy room items!');
      return;
    }
    if (buyingItemId) return;
    setBuyingItemId(variant.id);
    const res = await api.purchaseRoomItem(variant.id, token);
    setBuyingItemId(null);
    if (!res?.success) {
      const errMsg = res?.error === 'Unauthorized'
        ? 'Session expired — please sign out & sign in again'
        : (res?.error || 'Could not purchase item');
      showToast(errMsg);
      return;
    }
    useGameStore.setState({ coins: res.coins, diamonds: res.diamonds });
    setOwnedRoomItems((prev) => new Set(prev).add(variant.id));
    setPreviewBySlot((prev) => {
      const next = { ...prev };
      delete next[slot.name];
      return next;
    });
    const nextSlots = { ...assignedBySlot, [slot.name]: variant.id };
    setAssignedBySlot(nextSlots);
    api.saveRoomLoadout(nextSlots, lightColorId, token);
    showToast(res.message || `Purchased ${variant.label}!`);
  };

  const handleClearSlot = (slot: SlotMeta) => {
    setPreviewBySlot((prev) => {
      const next = { ...prev };
      delete next[slot.name];
      return next;
    });
    setAssignedBySlot((prev) => {
      const next = { ...prev };
      delete next[slot.name];
      return next;
    });
    showToast(`Cleared ${slot.label}`);
  };

  const handleCycleVariant = (slot: SlotMeta) => {
    const variants = getSlotVariants(slot);
    if (variants.length === 0) return;
    const current = effectiveSlots[slot.name];
    const idx = variants.findIndex((v) => v.id === current);
    const next = variants[(idx + 1) % variants.length];
    handleSelectOrPreviewVariant(slot, next.id);
  };

  const handleCycleView = () => {
    const refs = sceneRefs.current;
    if (!refs || !refs.roomBounds) return;
    const { center, size, min, max } = refs.roomBounds;
    const views = [
      { name: 'Room View', pos: new THREE.Vector3(center.x, min.y + 1.48, max.z - size.z * 0.14), yaw: 0, pitch: -0.04 },
      { name: 'Table View', pos: new THREE.Vector3(center.x, min.y + 1.38, center.z + 1.65), yaw: 0, pitch: -0.35 },
      { name: 'Fireplace', pos: new THREE.Vector3(center.x + 1.15, min.y + 1.45, center.z + 0.35), yaw: Math.PI / 2 - 0.15, pitch: -0.1 },
      { name: 'Door & Art', pos: new THREE.Vector3(center.x - 1.0, min.y + 1.45, center.z + 0.4), yaw: -Math.PI / 2 + 0.1, pitch: -0.05 },
    ];
    const nextIdx = (viewIndex + 1) % views.length;
    setViewIndex(nextIdx);
    const v = views[nextIdx];
    refs.camera.position.copy(v.pos);
    refs.camState.targetPos = v.pos;
    refs.camState.targetYaw = v.yaw;
    refs.camState.targetPitch = v.pitch;
    showToast(`Camera: ${v.name}`);
  };

  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.alexTopMats.forEach((m) => m.color.set(dress.topColor));
    refs.alexBottomMats.forEach((m) => m.color.set(dress.bottomColor));

    // Apply facial expression morph target
    refs.alexFaceMeshes.forEach((mesh) => {
      const dict = mesh.morphTargetDictionary;
      const infl = mesh.morphTargetInfluences;
      if (!dict || !infl) return;
      Object.keys(dict).forEach((k) => {
        infl[dict[k]] = k === dress.expression ? 1.0 : 0.0;
      });
    });

    // Switch character animation clip smoothly
    const targetAction = refs.alexActions[dress.animation];
    if (targetAction) {
      Object.entries(refs.alexActions).forEach(([name, act]) => {
        if (name !== dress.animation) act.fadeOut(0.25);
      });
      targetAction.reset().fadeIn(0.25).play();
    }
  }, [dress]);

  const focusCharacterPart = (part: 'full' | 'shirt' | 'pant' | 'shoes' = 'full') => {
    const refs = sceneRefs.current;
    if (!refs || !refs.alexGroup) return;
    const ap = refs.alexGroup.position;
    const targets: Record<'full' | 'shirt' | 'pant' | 'shoes', { y: number; z: number; pitch: number }> = {
      full: { y: 1.18, z: 1.95, pitch: -0.06 },
      shirt: { y: 1.24, z: 1.25, pitch: -0.06 },
      pant: { y: 0.82, z: 1.28, pitch: -0.14 },
      shoes: { y: 0.44, z: 1.35, pitch: -0.22 },
    };
    const t = targets[part];
    refs.camState.targetPos = new THREE.Vector3(ap.x, ap.y + t.y, ap.z + t.z);
    refs.camState.targetYaw = 0;
    refs.camState.targetPitch = t.pitch;
  };

  const loadCharacterIntoRoom = (charId: CharacterId, activeAnimToPlay: 'none' | ExternalAnimId = 'none') => {
    const refs = sceneRefs.current;
    if (!refs || !refs.roomBounds) return;
    const { matTopY, tableCenter } = refs.roomBounds;
    const loadId = ++charLoadSeqRef.current;

    if (refs.alexGroup) {
      refs.scene.remove(refs.alexGroup);
      refs.alexMixer?.stopAllAction();
      refs.alexGroup = null;
      refs.alexMixer = null;
      refs.alexActions = {};
      refs.alexFaceMeshes = [];
      refs.alexTopMats = [];
      refs.alexBottomMats = [];
    }

    const loader = new GLTFLoader();
    loader.load(
      `${baseUrl}3D/characters/${charId}.glb?v=9`,
      (charGltf) => {
        if (!sceneRefs.current?.roomBounds || loadId !== charLoadSeqRef.current) return;
        if (sceneRefs.current.alexGroup) {
          sceneRefs.current.scene.remove(sceneRefs.current.alexGroup);
          sceneRefs.current.alexMixer?.stopAllAction();
        }
        const charModel = charGltf.scene;
        charModel.position.set(tableCenter.x, matTopY, getCharacterZForAnim(sceneRefs.current.roomBounds, activeAnimToPlay));
        charModel.rotation.y = 0;
        sceneRefs.current.scene.add(charModel);

        const mixer = new THREE.AnimationMixer(charModel);
        const faceMeshes: THREE.Mesh[] = [];
        const topMats: THREE.MeshStandardMaterial[] = [];
        const bottomMats: THREE.MeshStandardMaterial[] = [];

        charModel.traverse((node) => {
          if ((node as THREE.Mesh).isMesh) {
            const m = node as THREE.Mesh;
            m.frustumCulled = false;
            if (m.morphTargetDictionary && m.morphTargetInfluences) {
              faceMeshes.push(m);
            }
            const mats = Array.isArray(m.material) ? m.material : [m.material];
            mats.forEach((mat) => {
              if (mat instanceof THREE.MeshStandardMaterial) {
                const mn = mat.name.toLowerCase();
                if (mn.includes('tops')) topMats.push(mat);
                if (mn.includes('bottoms')) bottomMats.push(mat);
                if (mat.transparent) {
                  mat.depthWrite = false;
                  mat.alphaTest = 0.05;
                }
              }
            });
          }
        });

        sceneRefs.current.alexGroup = charModel;
        sceneRefs.current.alexMixer = mixer;
        sceneRefs.current.alexFaceMeshes = faceMeshes;
        sceneRefs.current.alexTopMats = topMats;
        sceneRefs.current.alexBottomMats = bottomMats;

        // Re-apply current dress colors & expression
        topMats.forEach((m) => m.color.set(dress.topColor));
        bottomMats.forEach((m) => m.color.set(dress.bottomColor));
        faceMeshes.forEach((mesh) => {
          const dict = mesh.morphTargetDictionary;
          const infl = mesh.morphTargetInfluences;
          if (!dict || !infl) return;
          Object.keys(dict).forEach((k) => {
            infl[dict[k]] = k === dress.expression ? 1.0 : 0.0;
          });
        });

        if (activeAnimToPlay !== 'none') {
          const animFile = EXTERNAL_ANIMS[activeAnimToPlay].file;
          loader.load(`${baseUrl}${animFile}`, (animGltf) => {
            if (loadId !== charLoadSeqRef.current || !sceneRefs.current?.alexMixer || !sceneRefs.current.alexGroup || animGltf.animations.length === 0) return;
            playGroundedExternalAnimation(
              activeAnimToPlay,
              sceneRefs.current.alexGroup,
              sceneRefs.current.alexMixer,
              sceneRefs.current.alexActions,
              matTopY,
              animGltf.animations
            );
          });
        }
      },
      undefined,
      (e) => console.warn(`Could not load ${charId}.glb:`, e)
    );
  };

  const snapCharacterToMat = (charModel: THREE.Object3D, matTopY: number) => {
    charModel.updateMatrixWorld(true);
    const lToe = charModel.getObjectByName('J_Bip_L_ToeBase');
    const rToe = charModel.getObjectByName('J_Bip_R_ToeBase');
    const offsets = (charModel.userData.toeRestOffsets as { l: number; r: number } | undefined) ?? { l: 0.03, r: 0.03 };
    const tmp = new THREE.Vector3();
    const soleYs: number[] = [];
    if (lToe) {
      lToe.getWorldPosition(tmp);
      soleYs.push(tmp.y - offsets.l);
    }
    if (rToe) {
      rToe.getWorldPosition(tmp);
      soleYs.push(tmp.y - offsets.r);
    }
    if (soleYs.length > 0) {
      charModel.position.y += matTopY - Math.min(...soleYs);
    }
  };

  const cacheCharacterRestOffsets = (charModel: THREE.Object3D) => {
    if (charModel.userData.toeRestOffsets) return;
    charModel.updateMatrixWorld(true);
    const rootY = new THREE.Vector3().setFromMatrixPosition(charModel.matrixWorld).y;
    const lToe = charModel.getObjectByName('J_Bip_L_ToeBase');
    const rToe = charModel.getObjectByName('J_Bip_R_ToeBase');
    const hips = charModel.getObjectByName('J_Bip_C_Hips');
    const tmp = new THREE.Vector3();
    const lOff = lToe ? (lToe.getWorldPosition(tmp).y - rootY) : 0.03;
    const rOff = rToe ? (rToe.getWorldPosition(tmp).y - rootY) : 0.03;
    const hipsH = hips ? (hips.getWorldPosition(tmp).y - rootY) : 1.0522;
    charModel.userData.toeRestOffsets = { l: lOff, r: rOff };
    charModel.userData.restHipsY = hipsH;
  };

  const getCharacterZForAnim = (
    bounds: NonNullable<NonNullable<typeof sceneRefs.current>['roomBounds']>,
    animId: 'none' | ExternalAnimId
  ) => {
    const SEAT_FORWARD_OFFSET = 0.09; // Keeps back clear of backrest while centered on cushion
    const STAND_FRONT_CLEARANCE = 0.16;
    const chairZ = bounds.tableCenter.z - (bounds.tableHalfExtents.z + bounds.chairMetrics.frontDepth + TABLE_KNEE_CLEARANCE);
    if (animId === 'SittingLaughing' || animId === 'BreathingSittingLaughing') {
      return chairZ + bounds.chairMetrics.centerZ + SEAT_FORWARD_OFFSET;
    }
    return Math.min(
      chairZ + bounds.chairMetrics.frontDepth + STAND_FRONT_CLEARANCE,
      bounds.tableCenter.z - bounds.tableHalfExtents.z - 0.28
    );
  };

  const probeChairSurface = (chairObj: THREE.Object3D, matTopY: number) => {
    chairObj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(chairObj);
    const center = box.getCenter(new THREE.Vector3());
    const chairHeight = Math.max(0.3, box.max.y - matTopY);
    const raycaster = new THREE.Raycaster();

    // 1. Raycast downward onto the seat pan (start below backrest top so we hit the seat)
    const downDir = new THREE.Vector3(0, -1, 0);
    const probeTopY = matTopY + chairHeight * 0.68;
    const seatOffsets = [
      [0, 0],
      [-0.07, 0.04],
      [0.07, 0.04],
    ];
    let seatY: number | null = null;
    for (const [ox, oz] of seatOffsets) {
      raycaster.set(new THREE.Vector3(center.x + ox, probeTopY, center.z + oz), downDir);
      const hits = raycaster.intersectObject(chairObj, true);
      for (const h of hits) {
        if (h.point.y > matTopY + 0.14 && h.point.y < probeTopY - 0.01) {
          if (seatY === null || h.point.y > seatY) seatY = h.point.y;
          break;
        }
      }
    }
    const resolvedSeatY = seatY ?? (matTopY + chairHeight * 0.50);

    // 2. Raycast backward (-Z) onto the front face of the backrest
    const backDir = new THREE.Vector3(0, 0, -1);
    const startZ = box.max.z - 0.02;
    const backHeights = [0.14, 0.24, 0.34];
    let backrestFrontZ: number | null = null;
    for (const dy of backHeights) {
      raycaster.set(new THREE.Vector3(center.x, resolvedSeatY + dy, startZ), backDir);
      const hits = raycaster.intersectObject(chairObj, true);
      for (const h of hits) {
        if (h.point.z < startZ - 0.02 && h.point.z >= box.min.z - 0.02) {
          if (backrestFrontZ === null || h.point.z > backrestFrontZ) {
            backrestFrontZ = h.point.z;
          }
          break;
        }
      }
    }

    return {
      box,
      seatHeightAboveMat: Math.max(0.20, resolvedSeatY - matTopY),
      backrestFrontZ: backrestFrontZ ?? (box.min.z + 0.06),
    };
  };

  const fitCharacterAndChairs = (animId: 'none' | ExternalAnimId) => {
    const refs = sceneRefs.current;
    if (!refs || !refs.roomBounds) return;
    const b = refs.roomBounds;
    const charModel = refs.alexGroup;
    const isSitting = animId === 'SittingLaughing' || animId === 'BreathingSittingLaughing';
    const customChair0 = refs.placedGroup.children.find((c) => c.userData.isCustomChair);
    const activeChair0 = customChair0 || refs.tableChairs[0];

    let seatScale = 1;
    if (isSitting && charModel) {
      charModel.updateMatrixWorld(true);
      let hipsBone: THREE.Object3D | null = null;
      charModel.traverse((n) => {
        if (!hipsBone && (n.name === 'J_Bip_C_Hips' || /hips/i.test(n.name))) {
          hipsBone = n;
        }
      });
      if (hipsBone) {
        const hipsWorld = new THREE.Vector3();
        (hipsBone as THREE.Object3D).getWorldPosition(hipsWorld);
        const hipsHeightAboveMat = hipsWorld.y - b.matTopY;
        const seatTargetY = THREE.MathUtils.clamp(hipsHeightAboveMat - 0.075, 0.34, 0.56);
        let baseSeatY = b.activeChairBaseSeatY;
        if (activeChair0) {
          activeChair0.scale.setScalar(1);
          baseSeatY = probeChairSurface(activeChair0, b.matTopY).seatHeightAboveMat;
        }
        seatScale = THREE.MathUtils.clamp(seatTargetY / Math.max(0.20, baseSeatY), 0.72, 1.25);
      }
    }

    const scaledFront = b.activeChairFrontDepth * seatScale;
    const distX = b.tableHalfExtents.x + scaledFront + TABLE_KNEE_CLEARANCE;
    const distZ = b.tableHalfExtents.z + scaledFront + TABLE_KNEE_CLEARANCE;
    const offsets = [
      { dx: 0, dz: -distZ, rotY: 0 },
      { dx: distX, dz: 0, rotY: -Math.PI / 2 },
      { dx: 0, dz: distZ, rotY: Math.PI },
      { dx: -distX, dz: 0, rotY: Math.PI / 2 },
    ];

    refs.tableChairs.forEach((chair, idx) => {
      chair.scale.setScalar(seatScale);
      const s = offsets[idx];
      if (s) {
        chair.position.set(b.tableCenter.x + s.dx, b.matTopY, b.tableCenter.z + s.dz);
        chair.rotation.y = s.rotY;
      }
    });
    let customIdx = 0;
    refs.placedGroup.children.forEach((child) => {
      if (child.userData.isCustomChair) {
        child.scale.setScalar(seatScale);
        const s = offsets[customIdx++];
        if (s) {
          child.position.set(b.tableCenter.x + s.dx, b.matTopY, b.tableCenter.z + s.dz);
          child.rotation.y = s.rotY;
        }
      }
    });

    if (!charModel) return;
    if (isSitting) {
      charModel.updateMatrixWorld(true);
      let hipsBone: THREE.Object3D | null = null;
      charModel.traverse((n) => {
        if (!hipsBone && (n.name === 'J_Bip_C_Hips' || /hips/i.test(n.name))) {
          hipsBone = n;
        }
      });
      let targetHipsZ = b.tableCenter.z - distZ;
      if (activeChair0) {
        const surface = probeChairSurface(activeChair0, b.matTopY);
        targetHipsZ = Math.min(surface.box.max.z - 0.06, surface.backrestFrontZ + 0.11);
      }
      if (hipsBone) {
        const hipsWorld = new THREE.Vector3();
        (hipsBone as THREE.Object3D).getWorldPosition(hipsWorld);
        const hipsOffsetZ = hipsWorld.z - charModel.position.z;
        charModel.position.z = targetHipsZ - hipsOffsetZ;
      } else {
        charModel.position.z = targetHipsZ;
      }
    } else {
      charModel.position.z = getCharacterZForAnim(b, animId);
    }
  };

  const playGroundedExternalAnimation = (
    animId: ExternalAnimId,
    charModel: THREE.Object3D,
    mixer: THREE.AnimationMixer,
    actions: Record<string, THREE.AnimationAction>,
    matTopY: number,
    animations: THREE.AnimationClip[]
  ) => {
    cacheCharacterRestOffsets(charModel);
    mixer.stopAllAction();
    const matcher = EXTERNAL_ANIMS[animId].clipMatch;
    const rawClip = (matcher ? animations.find(matcher) : undefined) || animations[0];
    const clip = rawClip.clone();
    const hipsScale = ((charModel.userData.restHipsY as number) || 1.0522) / 1.0522;
    clip.tracks = clip.tracks
      .filter((t) => t.name.endsWith('.quaternion') || t.name === 'J_Bip_C_Hips.position')
      .map((t) => {
        if (t.name === 'J_Bip_C_Hips.position') {
          const scaled = t.clone();
          for (let i = 0; i < scaled.values.length; i++) {
            scaled.values[i] *= hipsScale;
          }
          return scaled;
        }
        return t;
      });
    const action = mixer.clipAction(clip);
    action.setLoop(THREE.LoopRepeat, Infinity);
    actions[animId] = action;
    charModel.position.y = matTopY;
    if (sceneRefs.current?.roomBounds) {
      charModel.position.z = getCharacterZForAnim(sceneRefs.current.roomBounds, animId);
    }
    action.reset().play();
    mixer.update(0);
    snapCharacterToMat(charModel, matTopY);
    fitCharacterAndChairs(animId);
  };

  useEffect(() => {
    return () => {
      liveStopRef.current?.();
      liveStopRef.current = null;
      liveFaceRef.current.active = false;
    };
  }, []);

  const handleToggleLiveMode = async () => {
    if (liveMode) {
      liveStopRef.current?.();
      liveStopRef.current = null;
      liveFaceRef.current.active = false;
      setLiveMode(false);
      // Restore selected preset expression
      const refs = sceneRefs.current;
      if (refs) {
        refs.alexFaceMeshes.forEach((mesh) => {
          const dict = mesh.morphTargetDictionary;
          const inf = mesh.morphTargetInfluences;
          if (!dict || !inf) return;
          Object.keys(dict).forEach((k) => {
            inf[dict[k]] = 0;
          });
          if (dress.expression !== 'neutral') {
            const targetKey = Object.keys(dict).find((k) => k.toLowerCase().includes(dress.expression));
            if (targetKey) inf[dict[targetKey]] = 1;
          }
        });
      }
      return;
    }

    if (liveModeLoading || !liveVideoRef.current) return;
    setLiveModeLoading(true);
    let hadError = false;
    const stop = await startLiveFaceTracker(
      liveVideoRef.current,
      (state) => {
        liveFaceRef.current = { active: true, state };
      },
      (errMsg) => {
        hadError = true;
        setLiveModeLoading(false);
        setLiveMode(false);
        liveFaceRef.current.active = false;
        setLoadError(null);
        showToast(errMsg);
      }
    );
    liveStopRef.current = stop;
    setLiveModeLoading(false);
    if (!hadError) {
      setLiveMode(true);
    }
  };

  const handleToggleExtAnim = (animId: ExternalAnimId) => {
    const refs = sceneRefs.current;
    if (!refs || !refs.alexMixer || !refs.alexGroup || !refs.roomBounds) return;
    const { matTopY } = refs.roomBounds;
    const { toast: label, file: animFile } = EXTERNAL_ANIMS[animId];

    if (activeExtAnim === animId) {
      refs.alexMixer.stopAllAction();
      refs.alexGroup.position.y = matTopY;
      fitCharacterAndChairs('none');
      setActiveExtAnim('none');
      showToast('T-Pose');
      return;
    }

    const existing = refs.alexActions[animId];
    if (existing) {
      cacheCharacterRestOffsets(refs.alexGroup);
      refs.alexMixer.stopAllAction();
      refs.alexGroup.position.y = matTopY;
      refs.alexGroup.position.z = getCharacterZForAnim(refs.roomBounds, animId);
      existing.reset().play();
      refs.alexMixer.update(0);
      snapCharacterToMat(refs.alexGroup, matTopY);
      fitCharacterAndChairs(animId);
      setActiveExtAnim(animId);
      showToast(label);
      return;
    }

    if (loadingExtAnim) return;
    setLoadingExtAnim(animId);
    const loader = new GLTFLoader();
    loader.load(
      `${baseUrl}${animFile}`,
      (animGltf) => {
        setLoadingExtAnim(null);
        if (!sceneRefs.current?.alexMixer || !sceneRefs.current.alexGroup || animGltf.animations.length === 0) return;
        playGroundedExternalAnimation(
          animId,
          sceneRefs.current.alexGroup,
          sceneRefs.current.alexMixer,
          sceneRefs.current.alexActions,
          sceneRefs.current.roomBounds?.matTopY ?? matTopY,
          animGltf.animations
        );
        setActiveExtAnim(animId);
        showToast(label);
      },
      undefined,
      (err) => {
        setLoadingExtAnim(null);
        console.error(`Failed to load ${animFile}:`, err);
        showToast(`Could not load ${label}`);
      }
    );
  };

  const handleSaveDress = () => {
    localStorage.setItem('rvstrangers_character_dress', JSON.stringify(dress));
    setShowDressModal(false);
    showToast(`Saved ${dress.character} (${dress.animation})`);
  };

  const selectedSlotMeta = slotsMeta.find((s) => s.name === selectedSlot);
  const selectedAssignedId = selectedSlotMeta ? assignedBySlot[selectedSlotMeta.name] : undefined;
  const selectedPreviewId = selectedSlotMeta ? previewBySlot[selectedSlotMeta.name] : undefined;
  const selectedVariants = getSlotVariants(selectedSlotMeta);
  const selectedPreviewVariant = selectedPreviewId
    ? selectedVariants.find((v) => v.id === selectedPreviewId)
    : undefined;

  useEffect(() => {
    const id = requestAnimationFrame(syncSlotScrollEdges);
    window.addEventListener('resize', syncSlotScrollEdges);
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('resize', syncSlotScrollEdges);
    };
  }, [selectedSlot, selectedVariants.length, showDressModal]);

  // Render crisp 3D thumbnails for items in the currently open slot drawer
  useEffect(() => {
    if (!selectedSlotMeta || showDressModal) return;
    const refs = sceneRefs.current;
    if (!refs) return;

    const SKIP_3D_THUMB = new Set([
      'SLOT_curtains',
      'SLOT_fireplace',
      'SLOT_window_view',
      'SLOT_walls',
      'SLOT_center_mat',
    ]);
    if (SKIP_3D_THUMB.has(selectedSlotMeta.name)) return;

    const renderThumb = (source: THREE.Object3D): string | null => {
      try {
        if (!thumbRendererRef.current) {
          const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
          r.setSize(128, 96);
          r.outputColorSpace = THREE.SRGBColorSpace;
          thumbRendererRef.current = r;
        }
        const r = thumbRendererRef.current;
        const sc = new THREE.Scene();
        if (sceneRefs.current?.customEnvMap) {
          sc.environment = sceneRefs.current.customEnvMap;
          sc.environmentIntensity = 0.85;
        }
        sc.add(new THREE.AmbientLight(0xffffff, 1.45));
        const dir = new THREE.DirectionalLight(0xfff5e6, 2.0);
        dir.position.set(2, 3, 2);
        sc.add(dir);

        const clone = source.clone(true);
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.scale.set(1, 1, 1);
        clone.visible = true;
        clone.traverse((o) => { o.visible = true; });
        sc.add(clone);
        clone.updateMatrixWorld(true);

        const box = new THREE.Box3().setFromObject(clone);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const maxDim = Math.max(size.x, size.y, size.z, 0.001);
        const scale = 1.25 / maxDim;
        clone.scale.setScalar(scale);
        clone.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

        const cam = new THREE.PerspectiveCamera(34, 128 / 96, 0.1, 20);
        cam.position.set(1.55, 1.12, 1.65);
        cam.lookAt(0, 0, 0);
        r.render(sc, cam);
        return r.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    };

    const nextThumbs: Record<string, string> = {};
    selectedVariants.forEach((variant) => {
      const key = `${selectedSlotMeta.name}::${variant.id}`;
      if (thumbUrls[key]) return;

      if (variant.assetUrl) {
        const fullUrl = variant.assetUrl.startsWith('http')
          ? variant.assetUrl
          : `${API_BASE_URL}${variant.assetUrl}`;
        const cached = roomModelCacheRef.current.get(fullUrl);
        if (cached) {
          const url = renderThumb(cached);
          if (url) nextThumbs[key] = url;
        } else if (!loadingModelUrlsRef.current.has(fullUrl)) {
          loadingModelUrlsRef.current.add(fullUrl);
          new GLTFLoader().load(
            fullUrl,
            (gltf) => {
              loadingModelUrlsRef.current.delete(fullUrl);
              roomModelCacheRef.current.set(fullUrl, gltf.scene);
              setModelLoadTick((t) => t + 1);
            },
            undefined,
            () => {
              loadingModelUrlsRef.current.delete(fullUrl);
            }
          );
        }
        return;
      }

      if (selectedSlotMeta.name === 'SLOT_center_desk_01' && variant.id === 'default_oak' && refs.defaultTableMeshes.length > 0) {
        const g = new THREE.Group();
        refs.defaultTableMeshes.forEach((m) => g.add(m.clone(true)));
        const url = renderThumb(g);
        if (url) nextThumbs[key] = url;
        return;
      }

      if (selectedSlotMeta.name === 'SLOT_ceiling_light_01' && variant.id === 'default_pendant' && refs.defaultPendantMeshes.length > 0) {
        const g = new THREE.Group();
        refs.defaultPendantMeshes.forEach((m) => g.add(m.clone(true)));
        const url = renderThumb(g);
        if (url) nextThumbs[key] = url;
        return;
      }

      if (selectedSlotMeta.name === 'SLOT_table_chairs' && refs.tableChairs.length > 0) {
        const chairClone = refs.tableChairs[0].clone(true);
        chairClone.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const cm = c as THREE.Mesh;
            const cMat = (Array.isArray(cm.material) ? cm.material[0] : cm.material);
            if (cMat instanceof THREE.MeshStandardMaterial) {
              const clonedMat = cMat.clone();
              if (cm.name.toLowerCase().includes('cushion') && variant.accent !== undefined) {
                clonedMat.color.setHex(variant.accent);
              } else {
                clonedMat.color.setHex(variant.color);
              }
              cm.material = clonedMat;
            }
          }
        });
        const url = renderThumb(chairClone);
        if (url) nextThumbs[key] = url;
        return;
      }

      const mesh = createVariantMesh(selectedSlotMeta, variant);
      const url = renderThumb(mesh);
      if (url) nextThumbs[key] = url;
    });

    if (Object.keys(nextThumbs).length > 0) {
      setThumbUrls((prev) => ({ ...prev, ...nextThumbs }));
    }
  }, [selectedSlotMeta, showDressModal, modelLoadTick, selectedVariants, thumbUrls]);
  const rawBase = import.meta.env.BASE_URL || './';
  const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  return (
    <div className="fixed inset-0 z-0 w-full h-[100dvh] overflow-hidden bg-[#120621] select-none">
      {/* Full-bleed 3D Room Canvas */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* Projected Outward '+' / Change Badges (Hidden while Character Editor or a Slot Inspector is open so hero 3D item stays clean) */}
      {showSlotRings && !showDressModal && !selectedSlot && !isLoading && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {projectedSlots.map((p) => {
            if (!p.visible) return null;
            const isAssigned = !!assignedBySlot[p.name];
            return (
              <button
                key={p.name}
                onClick={() => {
                  const meta = slotsMeta.find((s) => s.name === p.name);
                  if (meta) panCameraToSlot(meta);
                  else setSelectedSlot(p.name);
                }}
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
                      : isAssigned
                        ? 'bg-gradient-to-br from-[#F59E0B] to-[#EC4899] border-white/85'
                        : 'bg-gradient-to-br from-[#7C3AED] to-[#38E1FF] border-white/75'
                  }`}
                >
                  {isAssigned ? (
                    <RefreshCw className="w-3.5 h-3.5 text-white" />
                  ) : (
                    <Plus className="w-3.5 h-3.5 text-white" />
                  )}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Top Action Bar (Single responsive row: Exit, Room, Character + live wallet strip when inspecting a slot) */}
      <div className="fixed top-3 sm:top-4 inset-x-3 sm:inset-x-5 z-20 flex flex-col items-center gap-2 pointer-events-none">
        <div className="w-full max-w-lg grid grid-cols-3 gap-1.5 sm:gap-2.5 pointer-events-auto">
          <button
            onClick={() => setScreen('dashboard')}
            className="min-w-0 px-2 sm:px-3.5 py-2 rounded-2xl bg-gradient-to-b from-[#FF5D73] to-[#D91E46] hover:brightness-110 text-white border border-white/40 text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_16px_rgba(0,0,0,0.38)] transition-all active:scale-95"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Exit</span>
          </button>

          <button
            onClick={() => {
              if (showDressModal) {
                setShowDressModal(false);
                setShowEditor(true);
              } else {
                setShowEditor((v) => !v);
              }
            }}
            className={`min-w-0 px-2 sm:px-3.5 py-2 rounded-2xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap border shadow-[inset_0_1px_0_rgba(255,255,255,0.4),0_6px_16px_rgba(0,0,0,0.38)] transition-all active:scale-95 ${
              showEditor && !showDressModal
                ? 'bg-gradient-to-b from-[#4F7BFF] to-[#3B38D0] text-white border-white/45'
                : 'bg-[#1D1234]/85 text-purple-100 border-white/25 hover:bg-[#2A1A4A]/90'
            }`}
          >
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Room</span>
            {showEditor && !showDressModal ? <ChevronUp className="w-3.5 h-3.5 shrink-0" /> : <ChevronDown className="w-3.5 h-3.5 shrink-0" />}
          </button>

          <button
            onClick={() => {
              setSelectedSlot(null);
              setShowEditor(false);
              setCharEditorTab('outfits');
              setActiveOutfitSlot('shirt');
              focusCharacterPart('shirt');
              setShowDressModal(true);
            }}
            className={`min-w-0 px-2 sm:px-3.5 py-2 rounded-2xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 whitespace-nowrap border shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_6px_16px_rgba(0,0,0,0.38)] transition-all active:scale-95 ${
              showDressModal
                ? 'bg-gradient-to-r from-[#FF9F43] to-[#FF3E8D] text-white border-white/50'
                : 'bg-gradient-to-r from-[#F59E0B]/90 to-[#EC4899]/90 hover:brightness-110 text-white border-white/35'
            }`}
          >
            <Shirt className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Character</span>
          </button>
        </div>
      </div>

      {/* Top Foldable ROOM EDITOR Panel (Hidden in Character Editor or while inspecting a clicked slot) */}
      {showEditor && !showDressModal && !selectedSlotMeta && (
        <div className="fixed top-[60px] sm:top-[68px] inset-x-3 sm:inset-x-5 z-20 rounded-2xl bg-[#140B24]/85 backdrop-blur-xl border border-white/15 shadow-2xl p-3 pointer-events-auto">
          <div className="flex items-center justify-between gap-2 mb-1.5 px-1">
            <span className="text-[11px] font-extrabold tracking-wide text-white uppercase">
              Room Editor ({slotsMeta.length})
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-purple-200/85">
                Occupied: {occupiedCount} / {slotsMeta.length}
              </span>
              <button
                onClick={() => setShowSlotRings((v) => !v)}
                className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-cyan-200 border border-white/15"
              >
                {showSlotRings ? 'Hide +' : 'Show +'}
              </button>
              <button
                onClick={() => setShowEditor(false)}
                className="w-6 h-6 rounded-full bg-white/10 hover:bg-rose-500/80 text-white/85 hover:text-white border border-white/15 flex items-center justify-center transition-colors"
                title="Close Room Editor"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* All Options + Category Tabs (wrapped, no horizontal scroll) */}
          <div className="flex flex-wrap items-center gap-1 pb-2">
            {([
              { id: 'all_options', label: 'All Options' },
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
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold whitespace-nowrap transition-all ${
                  activeCategory === tab.id
                    ? 'bg-white/20 text-white border border-white/30'
                    : 'text-purple-200/70 hover:text-white hover:bg-white/5'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* All Options View -> 3x2 Grid of Category Cards with custom room_icons (no scroll) */}
          {activeCategory === 'all_options' ? (
            <div className="grid grid-cols-3 gap-1.5">
              {CATEGORY_CARDS.map((cat) => {
                const count = slotsMeta.filter((s) => s.category === cat.id).length;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className="px-2 py-2 rounded-xl border bg-white/5 border-white/12 hover:bg-white/12 hover:border-[#38E1FF]/50 flex items-center gap-2 text-left transition-all"
                  >
                    <img
                      src={`${baseUrl}3D/room_icons/${cat.iconFile}`}
                      alt={cat.label}
                      className="w-8 h-8 rounded-lg object-contain shrink-0"
                      draggable={false}
                    />
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold text-white truncate">{cat.label}</p>
                      <p className="text-[9px] text-purple-200/75">{count} slots</p>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            /* Category / All Slots Grid -> fits inside Room Editor without scrolling; clicking pans to slot */
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
              {filteredSlots.map((slot) => {
                const isSel = selectedSlot === slot.name;
                const assignedId = assignedBySlot[slot.name];
                const assignedLabel = assignedId
                  ? SLOT_VARIANTS[slot.variantGroup]?.find((v) => v.id === assignedId)?.label
                  : null;
                return (
                  <button
                    key={slot.name}
                    onClick={() => panCameraToSlot(slot)}
                    className={`px-2 py-1.5 rounded-xl border flex items-center justify-between gap-1.5 text-left transition-all ${
                      isSel
                        ? 'bg-[#2B194D]/95 border-[#38E1FF]'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] font-extrabold text-white truncate">{slot.label}</p>
                      <p className="text-[8.5px] text-purple-200/75 truncate">
                        {assignedLabel || 'Tap to view'}
                      </p>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 border ${
                        assignedId
                          ? 'bg-emerald-500/20 border-emerald-400/50 text-[10px]'
                          : 'bg-white/10 border-white/15 text-cyan-300'
                      }`}
                    >
                      {assignedId ? slot.emoji : <Crosshair className="w-3 h-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Selected Slot Hero Changer & Buyer Dock */}
      {!showDressModal && selectedSlotMeta && (() => {
        const activeVar = selectedPreviewVariant ?? selectedVariants.find((v) => v.id === selectedAssignedId);
        const renderCurrencyBadge = (priceText: string | undefined, large = false) => {
          if (!priceText) return null;
          const isGem = priceText.includes('💎');
          const num = priceText.replace(/[^0-9]/g, '');
          return (
            <span className="inline-flex items-center gap-1">
              {isGem ? (
                <DiamondIcon className={large ? 'w-[18px] h-[18px]' : 'w-3.5 h-3.5'} />
              ) : (
                <CoinIcon className={large ? 'w-[18px] h-[18px]' : 'w-3.5 h-3.5'} />
              )}
              <span className={large ? 'text-[13px] font-black leading-none' : undefined}>{num || priceText}</span>
            </span>
          );
        };
        const closeSlotView = () => {
          setPreviewBySlot({});
          setSelectedSlot(null);
          const refs = sceneRefs.current;
          if (refs) {
            refs.camState.targetPos = refs.defaultCamPos.clone();
            refs.camState.targetYaw = refs.defaultYaw;
            refs.camState.targetPitch = refs.defaultPitch;
          }
        };

        return (
        <div className="fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 w-[95vw] max-w-xl flex flex-col gap-2 pointer-events-none">
          {/* Floating Action Strip above shelf — keeps 3D item unobstructed */}
          <div className="flex items-center justify-between gap-2 px-1 pointer-events-auto">
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/95 backdrop-blur-xl border border-slate-200/90 shadow-[0_8px_24px_rgba(15,23,42,0.16)] min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  selectedPreviewVariant
                    ? 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]'
                    : selectedAssignedId
                      ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.6)]'
                      : 'bg-indigo-500'
                }`}
              />
              <span className="text-[11.5px] font-extrabold text-slate-900 truncate">{selectedSlotMeta.label}</span>
              {activeVar && (
                <span className="text-[10.5px] font-semibold text-slate-500 truncate hidden xs:inline">
                  • {activeVar.label}
                </span>
              )}
              {selectedAssignedId && !selectedPreviewVariant && !(selectedSlotMeta.name in DEFAULT_ASSIGNED_SLOTS) && (
                <button
                  onClick={() => handleClearSlot(selectedSlotMeta)}
                  className="ml-1 p-1 rounded-full bg-rose-50 hover:bg-rose-500 text-rose-600 hover:text-white border border-rose-200 transition-colors"
                  title="Remove item"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {selectedPreviewVariant ? (
                <button
                  disabled={buyingItemId !== null}
                  onClick={() => handleBuyPreviewedVariant(selectedSlotMeta, selectedPreviewVariant)}
                  className="px-4 py-1.5 rounded-full bg-gradient-to-b from-[#FFBE42] via-[#F97316] to-[#EA580C] hover:brightness-110 text-white text-[11px] font-black tracking-wide border border-amber-200/80 border-b-[3px] border-b-[#9A3412] shadow-[0_8px_22px_rgba(249,115,22,0.38)] flex items-center gap-1.5 active:translate-y-0.5 transition-all"
                >
                  {buyingItemId === selectedPreviewVariant.id ? (
                    <span>Unlocking...</span>
                  ) : (
                    <>
                      <span>Buy &amp; Equip</span>
                      <span className="px-2 py-0.5 rounded-full bg-black/20 flex items-center">
                        {renderCurrencyBadge(selectedPreviewVariant.price, true)}
                      </span>
                    </>
                  )}
                </button>
              ) : (
                selectedAssignedId && (
                  <button
                    onClick={() => handleCycleVariant(selectedSlotMeta)}
                    className="px-3.5 py-1.5 rounded-full bg-white/95 hover:bg-slate-50 text-slate-800 text-[11px] font-extrabold border border-slate-200/90 backdrop-blur-xl shadow-[0_8px_24px_rgba(15,23,42,0.16)] flex items-center gap-1.5 active:scale-95 transition-all"
                  >
                    <RefreshCw className="w-3 h-3 text-indigo-600" />
                    <span>Next</span>
                  </button>
                )
              )}

              <button
                onClick={closeSlotView}
                className="w-8 h-8 rounded-full bg-white/95 hover:bg-rose-500 text-slate-700 hover:text-white border border-slate-200/90 backdrop-blur-xl flex items-center justify-center shadow-[0_8px_24px_rgba(15,23,42,0.16)] active:scale-95 transition-all"
                title="Back to Room"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Clean White Studio Carousel Shelf */}
          <div className="rounded-[26px] bg-white/95 backdrop-blur-2xl border border-white shadow-[0_20px_50px_rgba(15,23,42,0.22),0_0_0_1px_rgba(15,23,42,0.06)] px-3 pt-3 pb-3 flex flex-col gap-2 pointer-events-auto">
            {/* Compact Light Color Swatches when Ceiling Light is open */}
            {selectedSlotMeta.name === 'SLOT_ceiling_light_01' && (
              <div className="flex items-center justify-between gap-2 px-1 pb-2 border-b border-slate-200/80">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Bulb Tint</span>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {LIGHT_COLOR_OPTIONS.map((lc) => {
                    const active = lightColorId === lc.id;
                    return (
                      <button
                        key={lc.id}
                        onClick={() => {
                          setLightColorId(lc.id);
                          showToast(`Light Color: ${lc.label}`);
                        }}
                        title={`${lc.label} (${lc.price})`}
                        className={`w-6 h-6 rounded-full border-2 transition-all shrink-0 ${
                          active ? 'border-indigo-500 scale-110 shadow-[0_0_10px_rgba(99,102,241,0.45)]' : 'border-slate-300 opacity-85 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: `#${lc.color.toString(16).padStart(6, '0')}` }}
                      />
                    );
                  })}
                </div>
              </div>
            )}

            <div className="relative">
              {selectedVariants.length === 0 ? (
                <div className="py-5 px-4 text-center text-xs font-semibold text-slate-500">
                  No items available for this slot yet.
                </div>
              ) : (
              <div
                ref={slotScrollRef}
                onScroll={syncSlotScrollEdges}
                className="flex items-stretch gap-2.5 overflow-x-auto no-scrollbar py-2.5 px-1.5 scroll-smooth"
              >
                {selectedVariants.map((variant) => {
                  const isEquipped = selectedAssignedId === variant.id && !selectedPreviewId;
                  const isPreviewing = selectedPreviewId === variant.id;
                  const isOwned = ownedRoomItems.has(variant.id);
                  const isDefault = !variant.price || variant.price === 'Free' || variant.priceAmount === 0;
                  const thumb =
                    thumbUrls[`${selectedSlotMeta.name}::${variant.id}`] ||
                    ((selectedSlotMeta.name === 'SLOT_window_view' || selectedSlotMeta.name === 'SLOT_curtains') &&
                    variant.assetUrl
                      ? variant.assetUrl.startsWith('http')
                        ? variant.assetUrl
                        : `${API_BASE_URL}${variant.assetUrl}`
                      : undefined);
                  const swatchHex = `#${variant.color.toString(16).padStart(6, '0')}`;
                  return (
                    <button
                      key={variant.id}
                      disabled={buyingItemId !== null}
                      onClick={() => handleSelectOrPreviewVariant(selectedSlotMeta, variant.id)}
                      className={`w-[98px] sm:w-[108px] shrink-0 rounded-2xl p-2 flex flex-col items-center gap-1.5 relative transition-all duration-200 active:scale-95 ${
                        isPreviewing
                          ? '-translate-y-0.5 scale-[1.02] bg-gradient-to-b from-amber-50 to-white ring-2 ring-amber-400 shadow-[0_8px_20px_rgba(245,158,11,0.28)]'
                          : isEquipped
                            ? '-translate-y-0.5 bg-gradient-to-b from-cyan-50 to-white ring-2 ring-cyan-500 shadow-[0_8px_18px_rgba(6,182,212,0.22)]'
                            : 'bg-slate-50/90 hover:bg-white border border-slate-200/90 hover:border-slate-300 shadow-sm hover:shadow-md'
                      }`}
                    >
                      {/* Clean Studio 3D Stage */}
                      <div className="w-full h-[60px] flex items-center justify-center relative overflow-hidden rounded-xl bg-gradient-to-b from-slate-100/90 to-slate-200/50 border border-slate-200/60">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={variant.label}
                            className={`w-full h-full object-contain drop-shadow-[0_6px_10px_rgba(15,23,42,0.22)] transition-transform duration-200 ${
                              isPreviewing || isEquipped ? 'scale-110' : ''
                            }`}
                            draggable={false}
                          />
                        ) : (
                          <div
                            className="w-10 h-10 rounded-full border border-white/80 flex items-center justify-center shadow-sm"
                            style={{ background: `radial-gradient(circle at 35% 35%, ${swatchHex}, #334155)` }}
                          >
                            <span className="text-lg drop-shadow">{variant.emoji}</span>
                          </div>
                        )}
                      </div>

                      <span className="text-[11px] font-bold text-slate-800 truncate w-full text-center leading-tight">
                        {variant.label}
                      </span>

                      <div
                        className={`w-full py-0.5 rounded-full text-[10px] font-extrabold flex items-center justify-center ${
                          isDefault
                            ? 'bg-slate-200/80 text-slate-600'
                            : isOwned
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : String(variant.price).includes('💎')
                                ? 'bg-sky-50 text-sky-700 border border-sky-200'
                                : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {isDefault ? (
                          <span>Default</span>
                        ) : isOwned ? (
                          <span>Owned ✓</span>
                        ) : (
                          renderCurrencyBadge(variant.price)
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
              )}

              {slotScrollEdges.canLeft && (
                <button
                  type="button"
                  onClick={() => slotScrollRef.current?.scrollBy({ left: -180, behavior: 'smooth' })}
                  className="absolute left-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/95 hover:bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700 hover:text-slate-900 shadow-md transition-all active:scale-95"
                  title="Scroll left"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
              )}

              {slotScrollEdges.canRight && (
                <button
                  type="button"
                  onClick={() => slotScrollRef.current?.scrollBy({ left: 180, behavior: 'smooth' })}
                  className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/95 hover:bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-700 hover:text-slate-900 shadow-md transition-all active:scale-95"
                  title="Scroll right"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>
        );
      })()}

      {/* Bottom Controls: Hidden in Character Editor or when a slot is clicked */}
      {!showDressModal && !selectedSlotMeta && (
      <div className="fixed bottom-4 inset-x-3 sm:inset-x-5 z-20 flex items-end justify-between pointer-events-none">
        <div className="pointer-events-auto">
          <VirtualJoystick
            label="LOOK"
            icon={<Eye className="w-4 h-4 text-white" />}
            accentClass="from-[#9D50FF] to-[#EC4899]"
            onChange={(nx, ny) => {
              inputStateRef.current.lookYaw = -nx;
              inputStateRef.current.lookPitch = ny;
            }}
          />
        </div>

        <div className="flex flex-col items-center gap-1.5 mb-2 pointer-events-auto">
          <button
            onClick={() => {
              const refs = sceneRefs.current;
              if (!refs) return;
              setViewIndex(0);
              refs.camState.targetPos = refs.defaultCamPos.clone();
              refs.camState.targetYaw = refs.defaultYaw;
              refs.camState.targetPitch = refs.defaultPitch;
              showToast('Camera: Default View');
            }}
            className="px-3 py-1.5 rounded-xl bg-[#140B24]/80 border border-white/20 backdrop-blur-md text-[10px] font-extrabold text-cyan-200 flex items-center gap-1.5 shadow-lg hover:bg-[#1E1036] active:scale-95 transition-all"
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Default View</span>
          </button>
          <button
            onClick={handleCycleView}
            className="px-3 py-1.5 rounded-xl bg-[#140B24]/80 border border-white/20 backdrop-blur-md text-[10px] font-extrabold text-purple-100 flex items-center gap-1.5 shadow-lg hover:bg-[#1E1036] active:scale-95 transition-all"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Change View</span>
          </button>
        </div>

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
      )}

      {/* Character Studio (Glossy bottom bar + expandable drawer; Edit Outfits open by default) */}
      {showDressModal && (
        <div className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md z-50 flex flex-col gap-2 pointer-events-auto">
          {charEditorTab === 'character' && (
            <div className="rounded-3xl bg-[#1E1433]/82 backdrop-blur-xl border border-white/25 p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-white/90">
                  🧑 Change Character ({dress.character})
                </label>
                <button
                  onClick={() => setCharEditorTab('none')}
                  className="w-6 h-6 rounded-full bg-gradient-to-b from-[#FF5B6E] to-[#E11D48] text-white border border-white/40 flex items-center justify-center shadow"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {CHARACTER_OPTIONS.map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => {
                      setDress((d) => ({ ...d, characterId: ch.id, character: ch.label }));
                      loadCharacterIntoRoom(ch.id, activeExtAnim);
                    }}
                    className={`px-2 py-2 rounded-full text-[11px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] transition-all ${
                      dress.characterId === ch.id
                        ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/60'
                        : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
                    }`}
                  >
                    {ch.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {charEditorTab === 'outfits' && (() => {
            const OUTFIT_SLOTS = [
              { key: 'shirt' as const, label: 'Shirt', options: ['Default', 'Street', 'Cyber', 'Classic'] },
              { key: 'pant' as const, label: 'Pant', options: ['Default', 'Cargo', 'Denim', 'Track'] },
              { key: 'shoes' as const, label: 'Shoes', options: ['Default', 'Sneakers', 'Boots', 'Runner'] },
            ];
            const expandedSlot = OUTFIT_SLOTS.find((s) => s.key === activeOutfitSlot) ?? null;
            return (
              <div className="rounded-3xl bg-[#1E1433]/82 backdrop-blur-xl border border-white/25 p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-extrabold uppercase tracking-wide text-white/90">
                    Edit Outfits
                  </label>
                  <button
                    onClick={() => {
                      setCharEditorTab('none');
                      focusCharacterPart('full');
                    }}
                    className="w-6 h-6 rounded-full bg-gradient-to-b from-[#FF5B6E] to-[#E11D48] text-white border border-white/40 flex items-center justify-center shadow"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Shirt, Pant, Shoes in one row (Shirt expanded by default, others shrunken) */}
                <div className="grid grid-cols-3 gap-1.5">
                  {OUTFIT_SLOTS.map((slot) => {
                    const isExpanded = activeOutfitSlot === slot.key;
                    return (
                      <button
                        key={slot.key}
                        onClick={() => {
                          if (isExpanded) {
                            setActiveOutfitSlot(null);
                            focusCharacterPart('full');
                          } else {
                            setActiveOutfitSlot(slot.key);
                            focusCharacterPart(slot.key);
                          }
                        }}
                        className={`py-1.5 px-2 rounded-full text-[11px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-all ${
                          isExpanded
                            ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/60'
                            : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
                        }`}
                      >
                        {slot.label}
                      </button>
                    );
                  })}
                </div>

                {expandedSlot && (
                  <div className="grid grid-cols-4 gap-1.5">
                    {expandedSlot.options.map((opt) => {
                      const active = outfitPlaceholders[expandedSlot.key] === opt;
                      return (
                        <button
                          key={opt}
                          onClick={() => {
                            setOutfitPlaceholders((p) => ({ ...p, [expandedSlot.key]: opt }));
                            showToast(`${expandedSlot.label}: ${opt} (Texture slot ready)`);
                          }}
                          className={`px-2 py-1.5 rounded-full text-[10px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] transition-all ${
                            active
                              ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/60'
                              : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                )}

                <button
                  onClick={() => {
                    handleSaveDress();
                    setCharEditorTab('none');
                    focusCharacterPart('full');
                  }}
                  className="w-full py-2 rounded-full bg-gradient-to-r from-[#38E1FF] via-[#9D50FF] to-[#EC4899] text-white text-xs font-extrabold border border-white/50 shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_4px_14px_rgba(0,0,0,0.35)]"
                >
                  Save Character Look
                </button>
              </div>
            );
          })()}

          {charEditorTab === 'preview' && (
            <div className="rounded-3xl bg-[#1E1433]/82 backdrop-blur-xl border border-white/25 p-3.5 shadow-[0_12px_36px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-extrabold uppercase tracking-wide text-white/90">
                  ✨ Preview Character
                </label>
                <button
                  onClick={() => setCharEditorTab('none')}
                  className="w-6 h-6 rounded-full bg-gradient-to-b from-[#FF5B6E] to-[#E11D48] text-white border border-white/40 flex items-center justify-center shadow"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Facial Expressions Preview */}
              <div>
                <label className="text-[10px] font-bold uppercase text-purple-200/75">😊 Facial Expression</label>
                <div className="grid grid-cols-3 gap-1.5 mt-1">
                  {EXPRESSION_OPTIONS.map((ex) => (
                    <button
                      key={ex.id}
                      onClick={() => setDress((d) => ({ ...d, expression: ex.id }))}
                      className={`px-2 py-1.5 rounded-full text-[10px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] flex items-center justify-center gap-1 transition-all ${
                        dress.expression === ex.id
                          ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/60'
                          : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
                      }`}
                    >
                      <span>{ex.emoji}</span>
                      <span>{ex.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Animation Commands: Load & Play external animations */}
              <div>
                <label className="text-[10px] font-bold uppercase text-purple-200/75">🏃 Animation</label>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {(Object.keys(EXTERNAL_ANIMS) as ExternalAnimId[]).map((animId) => {
                    const anim = EXTERNAL_ANIMS[animId];
                    const isPlaying = activeExtAnim === animId;
                    const isLoadingThis = loadingExtAnim === animId;
                    return (
                      <button
                        key={animId}
                        onClick={() => handleToggleExtAnim(animId)}
                        disabled={loadingExtAnim !== null}
                        className={`px-3 py-1.5 rounded-full text-[10.5px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] flex items-center gap-1.5 transition-all ${
                          isPlaying
                            ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/60 shadow-md'
                            : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
                        }`}
                      >
                        <span>{isLoadingThis ? '⏳' : isPlaying ? '⏸️' : '▶️'}</span>
                        <span>{isLoadingThis ? 'Loading...' : isPlaying ? `${anim.label} (Playing)` : anim.label}</span>
                      </button>
                    );
                  })}
                  <button
                    onClick={handleToggleLiveMode}
                    disabled={liveModeLoading}
                    className={`px-3 py-1.5 rounded-full text-[10.5px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.25)] flex items-center gap-1.5 transition-all ${
                      liveMode
                        ? 'bg-gradient-to-r from-[#FF4D6D] to-[#FF9F43] text-white border-white/70 shadow-[0_0_14px_rgba(255,77,109,0.55)]'
                        : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
                    }`}
                  >
                    <span>{liveModeLoading ? '⏳' : liveMode ? '🔴' : '🎥'}</span>
                    <span>{liveModeLoading ? 'Starting...' : liveMode ? 'Live Mode (On)' : 'Live Mode'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Glossy 3-button Bottom Bar below character */}
          <div className="rounded-2xl bg-[#1E1433]/85 backdrop-blur-xl border border-white/25 p-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] grid grid-cols-3 gap-1.5">
            <button
              onClick={() => {
                setCharEditorTab((t) => {
                  const next = t === 'character' ? 'none' : 'character';
                  focusCharacterPart('full');
                  return next;
                });
              }}
              className={`py-2 px-2 rounded-xl text-[10.5px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] flex items-center justify-center gap-1 transition-all ${
                charEditorTab === 'character'
                  ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/55'
                  : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
              }`}
            >
              <span>🧑</span>
              <span className="truncate">Change Character</span>
            </button>
            <button
              onClick={() => {
                setCharEditorTab((t) => {
                  const next = t === 'outfits' ? 'none' : 'outfits';
                  if (next === 'outfits') {
                    focusCharacterPart(activeOutfitSlot ?? 'shirt');
                  } else {
                    focusCharacterPart('full');
                  }
                  return next;
                });
              }}
              className={`py-2 px-2 rounded-xl text-[10.5px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] flex items-center justify-center gap-1 transition-all ${
                charEditorTab === 'outfits'
                  ? 'bg-gradient-to-r from-[#FF9F43] to-[#FF3E8D] text-white border-white/55'
                  : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
              }`}
            >
              <Shirt className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Edit Outfits</span>
            </button>
            <button
              onClick={() => {
                setCharEditorTab((t) => {
                  const next = t === 'preview' ? 'none' : 'preview';
                  focusCharacterPart('full');
                  return next;
                });
              }}
              className={`py-2 px-2 rounded-xl text-[10.5px] font-extrabold border shadow-[inset_0_1px_0_rgba(255,255,255,0.3)] flex items-center justify-center gap-1 transition-all ${
                charEditorTab === 'preview'
                  ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/55'
                  : 'bg-white/10 text-purple-100 border-white/20 hover:bg-white/15'
              }`}
            >
              <span>✨</span>
              <span className="truncate">Preview Character</span>
            </button>
          </div>
        </div>
      )}

      {/* Live Mode mirrored webcam PiP preview */}
      <video
        ref={liveVideoRef}
        muted
        playsInline
        className={
          liveMode
            ? 'fixed top-16 right-3 z-30 w-20 h-16 rounded-2xl object-cover -scale-x-100 border-2 border-rose-400/80 shadow-xl pointer-events-none'
            : 'hidden'
        }
      />

      {showLoaderOverlay && (
        <div
          className={`absolute inset-0 flex flex-col items-center justify-center gap-2.5 bg-[#120621]/95 backdrop-blur-md z-30 transition-opacity duration-500 ease-out ${
            isLoading ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
        >
          <Loader2 className="w-7 h-7 text-accent-light animate-spin" />
          <span className="text-xs font-bold tracking-wide text-purple-200/90">Loading Room...</span>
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
