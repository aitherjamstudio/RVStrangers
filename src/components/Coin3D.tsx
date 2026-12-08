import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface Coin3DProps {
  className?: string;
}

export const Coin3D: React.FC<Coin3DProps> = ({ className = 'w-6 h-6 sm:w-7 sm:h-7' }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rawBase = import.meta.env.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    const modelUrl = `${baseUrl}3D/models/coin.glb`;

    let width = container.clientWidth || 28;
    let height = container.clientHeight || 28;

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

    // Supersample the tiny icon canvas so the coin & RV emblem stay razor-sharp
    const supersampleRatio = Math.min(Math.max(window.devicePixelRatio || 1, 2.5), 4);
    renderer.setPixelRatio(supersampleRatio);
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 20);
    camera.position.set(0, 0, 2.35);
    camera.lookAt(0, 0, 0);

    // Crisp studio lighting for gold rim & purple RV face
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xfff6d1, 0x6d28d9, 1.1);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff5d6, 2.8);
    keyLight.position.set(1.2, 1.8, 2.8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffc300, 1.8);
    rimLight.position.set(-1.8, -0.8, -1.6);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let disposed = false;
    let animId = 0;

    const renderScene = () => {
      if (!disposed) {
        renderer.render(scene, camera);
      }
    };

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (disposed) return;

        const model = gltf.scene;
        const rawBox = new THREE.Box3().setFromObject(model);
        const rawSize = new THREE.Vector3();
        rawBox.getSize(rawSize);

        // Stand coin upright if exported lying flat on XZ
        if (rawSize.y < rawSize.x * 0.4 && rawSize.y < rawSize.z * 0.4) {
          model.rotation.x = Math.PI / 2;
        }

        model.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const maxDim = Math.max(size.x, size.y, size.z) || 1;
        const scale = 1.25 / maxDim;

        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

        const maxAniso = renderer.capabilities.getMaxAnisotropy();
        model.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) {
            const mat = (obj as THREE.Mesh).material;
            const mats = Array.isArray(mat) ? mat : [mat];
            mats.forEach((m: any) => {
              if (!m) return;
              for (const key of ['map', 'roughnessMap', 'metalnessMap', 'normalMap', 'emissiveMap']) {
                const tex = m[key];
                if (tex && tex.isTexture) {
                  tex.anisotropy = maxAniso;
                  tex.needsUpdate = true;
                }
              }
            });
          }
        });

        pivot.add(model);
        setLoaded(true);
        renderScene();
      },
      undefined,
      () => {
        // Keep fallback emoji visible on load error
      }
    );

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(16, Math.round(entry.contentRect.width));
        const h = Math.max(16, Math.round(entry.contentRect.height));
        if (w !== width || h !== height) {
          width = w;
          height = h;
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          renderer.setSize(width, height);
          renderScene();
        }
      }
    });
    resizeObserver.observe(container);

    let lastTime = performance.now();
    const animate = (now: number) => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      pivot.rotation.y += dt * 0.85;
      renderer.render(scene, camera);
    };
    animId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animId);
      resizeObserver.disconnect();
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
    <span className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      <span ref={mountRef} className="w-full h-full block" />
      {!loaded && (
        <span className="absolute inset-0 flex items-center justify-center text-xs sm:text-sm leading-none">
          🪙
        </span>
      )}
    </span>
  );
};
