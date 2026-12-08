import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface Coin3DProps {
  className?: string;
}

export const Coin3D: React.FC<Coin3DProps> = ({ className = 'w-5 h-5 sm:w-6 sm:h-6' }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const rawBase = import.meta.env.BASE_URL || './';
    const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
    const modelUrl = `${baseUrl}3D/models/coin.glb`;

    let width = container.clientWidth || 24;
    let height = container.clientHeight || 24;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'default',
      });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 20);
    camera.position.set(0, 0.08, 2.9);
    camera.lookAt(0, 0, 0);

    // Warm metallic lighting for coin
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.8);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xfff6d1, 0x7c3aed, 1.3);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff2c2, 3.0);
    keyLight.position.set(1.5, 2.2, 2.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffb703, 2.2);
    rimLight.position.set(-2.0, -1.0, -1.8);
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
        const scale = 1.45 / maxDim;

        model.scale.setScalar(scale);
        model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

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
