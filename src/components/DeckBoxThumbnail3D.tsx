import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

interface DeckBoxThumbnail3DProps {
  modelUrl?: string;
  textureUrl?: string;
  fallbackIcon?: string;
  alt: string;
  className?: string;
}

// Single shared offscreen WebGL renderer & caches so we never hit mobile WebGL context limits
const snapshotCache = new Map<string, string>();
const modelCache = new Map<string, Promise<THREE.Group>>();
let sharedRenderer: THREE.WebGLRenderer | null = null;
let renderQueue: Promise<void> = Promise.resolve();

const SNAP_W = 360;
const SNAP_H = 440;

function getSharedRenderer(): THREE.WebGLRenderer | null {
  if (typeof window === 'undefined') return null;
  if (!sharedRenderer) {
    try {
      sharedRenderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      sharedRenderer.setPixelRatio(1);
      sharedRenderer.setSize(SNAP_W, SNAP_H, false);
      sharedRenderer.outputColorSpace = THREE.SRGBColorSpace;
    } catch {
      return null;
    }
  }
  return sharedRenderer;
}

function loadModelTemplate(url: string): Promise<THREE.Group> {
  if (!modelCache.has(url)) {
    const loader = new GLTFLoader();
    modelCache.set(
      url,
      new Promise<THREE.Group>((resolve, reject) => {
        loader.load(
          url,
          (gltf) => resolve(gltf.scene),
          undefined,
          (err) => {
            modelCache.delete(url);
            reject(err);
          }
        );
      })
    );
  }
  return modelCache.get(url)!;
}

function loadTexture(url: string): Promise<THREE.Texture> {
  const loader = new THREE.TextureLoader();
  loader.setCrossOrigin('anonymous');
  return new Promise<THREE.Texture>((resolve, reject) => {
    loader.load(url, resolve, undefined, reject);
  });
}

function renderDeckSnapshot(modelUrl: string, textureUrl: string): Promise<string> {
  const cacheKey = `${modelUrl}|${textureUrl}`;
  const cached = snapshotCache.get(cacheKey);
  if (cached) return Promise.resolve(cached);

  const job = renderQueue.then(async () => {
    const already = snapshotCache.get(cacheKey);
    if (already) return already;

    const renderer = getSharedRenderer();
    if (!renderer) throw new Error('WebGL unavailable');

    const [template, tex] = await Promise.all([
      loadModelTemplate(modelUrl),
      loadTexture(textureUrl),
    ]);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, SNAP_W / SNAP_H, 0.05, 10);

    // Match DeckBox3D lighting for crisp neon rim + readable front artwork
    scene.add(new THREE.AmbientLight(0xffffff, 1.8));

    const keyLight = new THREE.DirectionalLight(0xffffff, 3.0);
    keyLight.position.set(-0.8, 1.8, 2.5);
    scene.add(keyLight);

    const rightRim = new THREE.DirectionalLight(0xff2e93, 3.6);
    rightRim.position.set(2.5, 1.0, -0.6);
    scene.add(rightRim);

    const leftRim = new THREE.DirectionalLight(0xd946ef, 2.2);
    leftRim.position.set(-2.5, 0.8, -0.6);
    scene.add(leftRim);

    const topLight = new THREE.DirectionalLight(0x38bdf8, 2.2);
    topLight.position.set(0, 3.0, 0.2);
    scene.add(topLight);

    const bottomFill = new THREE.DirectionalLight(0xa855f7, 1.3);
    bottomFill.position.set(0, -2.0, 1.0);
    scene.add(bottomFill);

    const pivot = new THREE.Group();
    pivot.rotation.set(0.08, 0.34, 0);
    scene.add(pivot);

    const clone = template.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    clone.position.set(-center.x, -center.y, -center.z);
    pivot.add(clone);

    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    tex.needsUpdate = true;

    const customMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.25,
      metalness: 0.05,
    });

    clone.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        (child as THREE.Mesh).material = customMat;
      }
    });

    const maxDim = Math.max(size.x, size.y, size.z) || 0.1;
    const fovRad = (camera.fov * Math.PI) / 180;
    const distance = ((maxDim / 2) / Math.tan(fovRad / 2)) * 1.24;
    camera.position.set(0, 0, Math.max(distance, 0.22));
    camera.lookAt(0, 0, 0);

    renderer.clear();
    renderer.render(scene, camera);
    const dataUrl = renderer.domElement.toDataURL('image/png');

    customMat.dispose();
    tex.dispose();

    snapshotCache.set(cacheKey, dataUrl);
    return dataUrl;
  });

  renderQueue = job.then(
    () => {},
    () => {}
  );

  return job;
}

export const DeckBoxThumbnail3D: React.FC<DeckBoxThumbnail3DProps> = ({
  modelUrl,
  textureUrl,
  fallbackIcon = '🎴',
  alt,
  className = 'w-full h-full object-contain',
}) => {
  const rawBase = import.meta.env.BASE_URL || './';
  const baseUrl = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;
  const resolvedModelUrl = modelUrl || `${baseUrl}3D/models/default_box.glb`;
  const cacheKey = textureUrl ? `${resolvedModelUrl}|${textureUrl}` : '';

  const [src, setSrc] = useState<string | null>(() =>
    cacheKey ? snapshotCache.get(cacheKey) || null : null
  );

  useEffect(() => {
    if (!textureUrl) {
      setSrc(null);
      return;
    }

    const cached = snapshotCache.get(cacheKey);
    if (cached) {
      setSrc(cached);
      return;
    }

    let cancelled = false;
    renderDeckSnapshot(resolvedModelUrl, textureUrl)
      .then((dataUrl) => {
        if (!cancelled) setSrc(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setSrc(null);
      });

    return () => {
      cancelled = true;
    };
  }, [cacheKey, resolvedModelUrl, textureUrl]);

  if (!src) {
    return (
      <span className="text-4xl sm:text-5xl drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)] animate-pulse">
        {fallbackIcon}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={`${className} drop-shadow-[0_10px_18px_rgba(0,0,0,0.55)] select-none`}
      draggable={false}
    />
  );
};
