import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Loader2, Sun, Sparkles, Flame, RotateCcw, Plus, X, Layers } from 'lucide-react';

type LightPresetId = 'cozy' | 'daylight' | 'neon';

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

function formatSlotLabel(slotName: string): string {
  return slotName
    .replace(/^SLOT_/, '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export const HomeRoomView: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [preset, setPreset] = useState<LightPresetId>('cozy');
  const [showSlots, setShowSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string | null>(null);
  const [slotCount, setSlotCount] = useState(0);

  const sceneRefs = useRef<{
    scene: THREE.Scene;
    renderer: THREE.WebGLRenderer;
    camera: THREE.PerspectiveCamera;
    controls: OrbitControls;
    ambient: THREE.AmbientLight;
    hemi: THREE.HemisphereLight;
    sun: THREE.DirectionalLight;
    ceilingLight: THREE.PointLight;
    accentLight: THREE.PointLight;
    downlightMaterials: THREE.MeshStandardMaterial[];
    slotMarkersGroup: THREE.Group;
    slotMeshes: THREE.Mesh[];
    defaultCamPos: THREE.Vector3;
    defaultTarget: THREE.Vector3;
  } | null>(null);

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
    camera.position.set(0, 1.5, 2.5);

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

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.07;
    controls.enablePan = false;
    controls.rotateSpeed = 0.65;
    controls.zoomSpeed = 0.8;
    controls.minPolarAngle = Math.PI * 0.2;
    controls.maxPolarAngle = Math.PI * 0.66;

    // Room lighting rig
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
    slotMarkersGroup.visible = false;
    scene.add(slotMarkersGroup);
    const slotMeshes: THREE.Mesh[] = [];

    const defaultCamPos = new THREE.Vector3(0, 1.5, 2.5);
    const defaultTarget = new THREE.Vector3(0, 1.3, 0);

    sceneRefs.current = {
      scene,
      renderer,
      camera,
      controls,
      ambient,
      hemi,
      sun,
      ceilingLight,
      accentLight,
      downlightMaterials,
      slotMarkersGroup,
      slotMeshes,
      defaultCamPos,
      defaultTarget,
    };

    const loader = new GLTFLoader();
    let isDisposed = false;

    const ringGeo = new THREE.RingGeometry(0.12, 0.17, 24);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x38e1ff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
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

        ceilingLight.position.set(center.x, box.max.y - size.y * 0.14, center.z);
        ceilingLight.distance = maxSpan * 2.5;

        accentLight.position.set(
          center.x - size.x * 0.25,
          box.min.y + size.y * 0.48,
          center.z - size.z * 0.25
        );
        accentLight.distance = maxSpan * 2.0;

        sun.position.set(center.x + size.x * 0.6, box.max.y + 3, center.z - size.z * 0.6);

        let detectedSlots = 0;
        room.traverse((child) => {
          if (child.name.startsWith('SLOT_')) {
            detectedSlots++;
            const worldPos = new THREE.Vector3();
            child.getWorldPosition(worldPos);
            const marker = new THREE.Mesh(ringGeo, ringMat.clone());
            marker.position.copy(worldPos);
            marker.position.y += 0.04;
            if (!child.name.includes('wall_art')) {
              marker.rotation.x = -Math.PI / 2;
            } else {
              const worldQuat = new THREE.Quaternion();
              child.getWorldQuaternion(worldQuat);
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
        setSlotCount(detectedSlots);

        // Reference view: standing near front wall looking toward back window
        defaultTarget.set(center.x, box.min.y + size.y * 0.43, center.z - size.z * 0.12);
        defaultCamPos.set(
          center.x,
          box.min.y + size.y * 0.46,
          box.max.z - size.z * 0.12
        );

        camera.position.copy(defaultCamPos);
        controls.target.copy(defaultTarget);
        controls.minDistance = 0.35;
        controls.maxDistance = Math.max(size.x, size.z) * 0.55;
        controls.update();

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

    // Tap raycasting for slot markers
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!slotMarkersGroup.visible || slotMeshes.length === 0) return;
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 8) return; // Ignore drags

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(slotMeshes, false);
      if (hits.length > 0) {
        const slotName = hits[0].object.userData.slotName as string;
        setSelectedSlot(slotName);
        slotMeshes.forEach((m) => {
          const mat = m.material as THREE.MeshBasicMaterial;
          mat.color.setHex(m.userData.slotName === slotName ? 0xec4899 : 0x38e1ff);
        });
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    let animId = 0;
    const animate = () => {
      animId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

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
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      renderer.dispose();
      sceneRefs.current = null;
    };
  }, []);

  // Apply lighting preset dynamically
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

  // Toggle 3D slot markers visibility
  useEffect(() => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.slotMarkersGroup.visible = showSlots;
    if (!showSlots) {
      setSelectedSlot(null);
      refs.slotMeshes.forEach((m) => {
        (m.material as THREE.MeshBasicMaterial).color.setHex(0x38e1ff);
      });
    }
  }, [showSlots]);

  const handleResetView = () => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.camera.position.copy(refs.defaultCamPos);
    refs.controls.target.copy(refs.defaultTarget);
    refs.controls.update();
  };

  return (
    <div className="fixed inset-0 z-0 w-full h-[100dvh] overflow-hidden bg-[#120621]">
      {/* Full-bleed 3D Room Canvas */}
      <div ref={mountRef} className="w-full h-full touch-none" />

      {/* In-Canvas Floating Lighting & Camera Controls (below TopNav) */}
      <div className="fixed top-[72px] sm:top-[80px] right-3 sm:right-5 z-20 flex items-center gap-1.5 pointer-events-auto">
        {([
          { id: 'cozy', label: 'Cozy', Icon: Flame },
          { id: 'daylight', label: 'Day', Icon: Sun },
          { id: 'neon', label: 'Neon', Icon: Sparkles },
        ] as const).map(({ id, label, Icon }) => {
          const active = preset === id;
          return (
            <button
              key={id}
              onClick={() => setPreset(id)}
              className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold flex items-center gap-1 transition-all border backdrop-blur-md shadow-lg ${
                active
                  ? 'bg-gradient-to-r from-[#9D50FF] to-[#EC4899] text-white border-white/50'
                  : 'bg-[#140724]/65 text-purple-100/90 border-white/15 hover:bg-[#140724]/85'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          );
        })}

        <button
          onClick={handleResetView}
          title="Reset camera"
          className="p-1.5 rounded-full bg-[#140724]/65 border border-white/15 text-purple-100/90 hover:text-white hover:bg-[#140724]/85 backdrop-blur-md shadow-lg transition-all"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* In-Canvas Floating Customize / Slots Button (above BottomNav) */}
      <div className="fixed bottom-[86px] sm:bottom-[94px] right-3 sm:right-5 z-20 flex items-center gap-2 pointer-events-auto">
        <button
          onClick={() => setShowSlots((v) => !v)}
          className={`px-3.5 py-2 rounded-full text-xs font-extrabold flex items-center gap-1.5 transition-all border backdrop-blur-md shadow-xl ${
            showSlots
              ? 'bg-gradient-to-r from-[#38E1FF] to-[#9D50FF] text-white border-white/50'
              : 'bg-[#140724]/75 text-white border-white/20 hover:bg-[#140724]/90'
          }`}
        >
          {showSlots ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          <span>{showSlots ? 'Hide Slots' : `Slots (${slotCount})`}</span>
        </button>
      </div>

      {/* Selected Slot Pill (above BottomNav, left side) */}
      {showSlots && (
        <div className="fixed bottom-[86px] sm:bottom-[94px] left-3 sm:left-5 z-20 max-w-[60vw] pointer-events-auto">
          <div className="px-3.5 py-2 rounded-2xl bg-[#140724]/85 border border-white/20 backdrop-blur-md shadow-xl flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#38E1FF] shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold text-white truncate">
                {selectedSlot ? formatSlotLabel(selectedSlot) : 'Tap any blue ring'}
              </p>
              <p className="text-[10px] text-purple-200/80 truncate">
                {selectedSlot ? 'Furniture & decor placement ready' : `${slotCount} room slots active`}
              </p>
            </div>
          </div>
        </div>
      )}

      {isLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#120621]/90 backdrop-blur-sm z-10">
          <Loader2 className="w-7 h-7 text-accent-light animate-spin" />
          <span className="text-xs font-bold text-purple-200/90">
            Loading Room...
          </span>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center p-4 text-center bg-[#120621]/95 z-10">
          <p className="text-xs font-bold text-rose-300">{loadError}</p>
        </div>
      )}
    </div>
  );
};
