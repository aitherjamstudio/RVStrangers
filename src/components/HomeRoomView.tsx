import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Loader2, Sun, Sparkles, Flame, RotateCcw } from 'lucide-react';

type LightPresetId = 'cozy' | 'daylight' | 'neon';

interface LightPreset {
  id: LightPresetId;
  label: string;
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
    label: 'Cozy Warm',
    ambientColor: 0xffe8d6,
    ambientIntensity: 0.75,
    hemiSky: 0xfff1e0,
    hemiGround: 0x3b234a,
    hemiIntensity: 1.15,
    sunColor: 0xffd2a6,
    sunIntensity: 1.8,
    ceilingColor: 0xffdfb8,
    ceilingIntensity: 2.2,
    accentColor: 0xd946ef,
    accentIntensity: 0.85,
    emissiveColor: 0xffe4b5,
    emissiveIntensity: 1.6,
    exposure: 1.15,
    bgColor: 0x160926,
  },
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    ambientColor: 0xf4f7ff,
    ambientIntensity: 0.9,
    hemiSky: 0xe6f2ff,
    hemiGround: 0x6b5b73,
    hemiIntensity: 1.35,
    sunColor: 0xfffaf0,
    sunIntensity: 2.4,
    ceilingColor: 0xffffff,
    ceilingIntensity: 1.4,
    accentColor: 0x60a5fa,
    accentIntensity: 0.45,
    emissiveColor: 0xffffff,
    emissiveIntensity: 1.1,
    exposure: 1.2,
    bgColor: 0x1f293d,
  },
  neon: {
    id: 'neon',
    label: 'Neon Vibe',
    ambientColor: 0x7c3aed,
    ambientIntensity: 0.65,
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

export const HomeRoomView: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [preset, setPreset] = useState<LightPresetId>('cozy');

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
    const height = container.clientHeight || window.innerHeight - 160;

    const initial = LIGHT_PRESETS.cozy;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initial.bgColor);

    const camera = new THREE.PerspectiveCamera(58, width / height, 0.05, 80);
    camera.position.set(0, 1.5, 2.2);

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
    controls.minPolarAngle = Math.PI * 0.18;
    controls.maxPolarAngle = Math.PI * 0.68;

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
    sun.position.set(4, 6, 3);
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
    const defaultCamPos = new THREE.Vector3(0, 1.5, 2.2);
    const defaultTarget = new THREE.Vector3(0, 1.1, 0);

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
      defaultCamPos,
      defaultTarget,
    };

    const loader = new GLTFLoader();
    let isDisposed = false;

    loader.load(
      roomUrl,
      (gltf) => {
        if (isDisposed) return;
        const room = gltf.scene;
        scene.add(room);

        // Compute room bounds so camera sits naturally inside at eye level
        const box = new THREE.Box3().setFromObject(room);
        const center = box.getCenter(new THREE.Vector3());
        const size = box.getSize(new THREE.Vector3());
        const maxSpan = Math.max(size.x, size.z, 1);

        // Position ceiling & accent lights inside the room bounds
        ceilingLight.position.set(center.x, box.max.y - size.y * 0.14, center.z);
        ceilingLight.distance = maxSpan * 2.5;

        accentLight.position.set(
          center.x - size.x * 0.25,
          box.min.y + size.y * 0.48,
          center.z - size.z * 0.25
        );
        accentLight.distance = maxSpan * 2.0;

        sun.position.set(center.x + size.x * 0.8, box.max.y + 3, center.z + size.z * 0.6);

        // Give ceiling downlights a subtle emissive glow
        room.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            const mesh = child as THREE.Mesh;
            const nameLower = mesh.name.toLowerCase();
            const isLightFixture =
              nameLower.includes('downlight') ||
              nameLower.includes('lamp') ||
              nameLower.includes('bulb') ||
              nameLower.includes('light');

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

        // Place camera at front of room looking toward the back window (matches reference view)
        defaultTarget.set(center.x, box.min.y + size.y * 0.43, center.z - size.z * 0.12);
        defaultCamPos.set(
          center.x,
          box.min.y + size.y * 0.46,
          box.max.z - size.z * 0.14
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
      const h = container.clientHeight || window.innerHeight - 160;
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
      controls.dispose();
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

  const handleResetView = () => {
    const refs = sceneRefs.current;
    if (!refs) return;
    refs.camera.position.copy(refs.defaultCamPos);
    refs.controls.target.copy(refs.defaultTarget);
    refs.controls.update();
  };

  return (
    <div className="w-full h-[calc(100dvh-140px)] min-h-[420px] flex flex-col gap-2.5 pb-20 pt-1">
      {/* Header + Lighting Controls */}
      <div className="flex items-center justify-between gap-2 px-1">
        <div>
          <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight">
            My Home Room
          </h2>
          <p className="text-[11px] text-purple-200/75">
            Drag to look around • Pinch to zoom
          </p>
        </div>

        <div className="flex items-center gap-1.5">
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
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-all border ${
                  active
                    ? 'bg-gradient-to-r from-[#9D50FF] to-[#EC4899] text-white border-white/40 shadow-md'
                    : 'bg-white/5 text-purple-200/80 border-white/10 hover:bg-white/10'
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
            className="p-1.5 rounded-xl bg-white/5 border border-white/10 text-purple-200/80 hover:text-white hover:bg-white/10 transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3D Room Viewport */}
      <div className="relative flex-1 w-full rounded-3xl overflow-hidden border border-white/15 bg-[#120621] shadow-2xl">
        <div ref={mountRef} className="w-full h-full touch-none" />

        {isLoading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#120621]/90 backdrop-blur-sm">
            <Loader2 className="w-7 h-7 text-accent-light animate-spin" />
            <span className="text-xs font-bold text-purple-200/90">
              Loading Default Room...
            </span>
          </div>
        )}

        {loadError && (
          <div className="absolute inset-0 flex items-center justify-center p-4 text-center bg-[#120621]/95">
            <p className="text-xs font-bold text-rose-300">{loadError}</p>
          </div>
        )}
      </div>
    </div>
  );
};
