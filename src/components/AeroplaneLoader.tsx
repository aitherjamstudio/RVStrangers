import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface AeroplaneLoaderProps {
  onComplete: () => void;
  durationMs?: number;
}

export const AeroplaneLoader: React.FC<AeroplaneLoaderProps> = ({
  onComplete,
  durationMs = 3000,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onComplete();
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [onComplete, durationMs]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rawBase = import.meta.env.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    const modelUrl = `${baseUrl}3D/models/aeroplane.glb`;

    let width = container.clientWidth || 320;
    let height = container.clientHeight || 260;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 30);
    camera.position.set(0, 0.35, 4.2);
    camera.lookAt(0, 0, 0);

    // Sky & studio lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xbae6fd, 0x7c3aed, 1.4);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 2.8);
    keyLight.position.set(2.5, 4.0, 3.0);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 2.0);
    rimLight.position.set(-3.0, 1.0, -2.5);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    pivot.rotation.y = Math.PI * 0.28;
    scene.add(pivot);

    let mixer: THREE.AnimationMixer | null = null;
    let disposed = false;
    let animId = 0;

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 2.2 / maxDim;

        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
        pivot.add(model);

        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          gltf.animations.forEach((clip) => {
            mixer?.clipAction(clip).play();
          });
        }
      },
      undefined,
      () => {}
    );

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(120, Math.round(entry.contentRect.width));
        const h = Math.max(120, Math.round(entry.contentRect.height));
        if (w !== width || h !== height) {
          width = w;
          height = h;
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          renderer.setSize(width, height);
        }
      }
    });
    resizeObserver.observe(container);

    const startTime = performance.now();
    let lastTime = startTime;

    const animate = (now: number) => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);

      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      const elapsed = (now - startTime) / 1000;

      if (mixer) {
        mixer.update(dt);
      }

      // Smooth airborne flight bobbing, banking & pitch
      pivot.position.y = Math.sin(elapsed * 2.8) * 0.16;
      pivot.position.x = Math.sin(elapsed * 1.4) * 0.1;
      pivot.rotation.z = 0.08 + Math.sin(elapsed * 2.0) * 0.09;
      pivot.rotation.x = -0.06 + Math.cos(elapsed * 2.3) * 0.05;

      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
      mixer?.stopAllAction();
      pivot.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((m) => m?.dispose());
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-b from-[#0B0420] via-[#1C0B47] to-[#34147A] flex flex-col items-center justify-center px-6 select-none font-comfortaa overflow-hidden">
      {/* Ambient Sky Glow */}
      <div className="absolute w-80 h-80 rounded-full bg-cyan-400/20 blur-[110px] pointer-events-none" />
      <div className="absolute bottom-10 w-96 h-96 rounded-full bg-fuchsia-500/20 blur-[120px] pointer-events-none" />

      {/* Passing Wind / Cloud Streaks */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden opacity-45">
        <div className="absolute top-[22%] w-28 h-1 rounded-full bg-gradient-to-r from-transparent via-cyan-200 to-transparent animate-[windStreak_1.1s_linear_infinite]" />
        <div className="absolute top-[36%] w-40 h-1 rounded-full bg-gradient-to-r from-transparent via-white/80 to-transparent animate-[windStreak_0.85s_linear_infinite_0.25s]" />
        <div className="absolute top-[52%] w-24 h-1 rounded-full bg-gradient-to-r from-transparent via-purple-200 to-transparent animate-[windStreak_1.25s_linear_infinite_0.5s]" />
        <div className="absolute top-[64%] w-36 h-1 rounded-full bg-gradient-to-r from-transparent via-sky-200/80 to-transparent animate-[windStreak_0.95s_linear_infinite_0.15s]" />
      </div>

      {/* 3D Aeroplane Canvas */}
      <div ref={mountRef} className="relative z-10 w-full max-w-sm h-64 sm:h-72" />

      {/* Flight Status + 3-Second Progress Bar */}
      <div className="relative z-10 w-full max-w-xs text-center space-y-3 mt-1">
        <h3 className="text-base sm:text-lg font-black text-white tracking-tight">
          Taking Off Online...
        </h3>
        <p className="text-xs text-purple-200/80">
          Connecting you to players around the world
        </p>
        <div className="w-full h-2.5 rounded-full bg-white/10 border border-white/15 overflow-hidden p-0.5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#38E1FF] via-[#A855F7] to-[#EC4899]"
            style={{ animation: `flightProgress ${durationMs}ms linear forwards` }}
          />
        </div>
      </div>

      <style>{`
        @keyframes windStreak {
          0% { transform: translateX(110vw); opacity: 0; }
          20% { opacity: 0.9; }
          80% { opacity: 0.9; }
          100% { transform: translateX(-45vw); opacity: 0; }
        }
        @keyframes flightProgress {
          0% { width: 0%; }
          100% { width: 100%; }
        }
      `}</style>
    </div>
  );
};
