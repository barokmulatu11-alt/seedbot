/**
 * @file SeedMarkers.jsx — Photorealistic seeds with gravity, bounce, and dust
 * Seeds are small terracotta spheres that fall, bounce, and settle into furrows.
 * Dust particle bursts appear on impact.
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useRobotState } from '../simulation/useRobotState.jsx';

const MAX_SEEDS = 250;
const MAX_DUST  = 40;

export default function SeedMarkers() {
  const { seeds } = useRobotState();
  const seedMeshRef = useRef();
  const dustMeshRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Seed geometry & material — realistic dried corn/legume shape
  const { seedGeo, seedMat } = useMemo(() => {
    const geo = new THREE.SphereGeometry(0.038, 12, 10);
    geo.scale(0.7, 1.25, 0.85); // Oblong shape like a grain/kernel

    // Create a wrinkled organic bump map
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#888888';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 400; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const v = 80 + Math.random() * 80;
      ctx.fillStyle = `rgb(${v}, ${v}, ${v})`;
      ctx.beginPath();
      ctx.arc(x, y, 0.5 + Math.random(), 0, Math.PI * 2);
      ctx.fill();
    }
    const bumpTexture = new THREE.CanvasTexture(canvas);
    bumpTexture.wrapS = THREE.RepeatWrapping;
    bumpTexture.wrapT = THREE.RepeatWrapping;

    // Organic dried seed material
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#e0a94e', // Natural golden/tan grain color
      roughness: 0.85,
      metalness: 0.0,
      clearcoat: 0.05,
      clearcoatRoughness: 0.8,
      bumpMap: bumpTexture,
      bumpScale: 0.003,
    });

    return { seedGeo: geo, seedMat: mat };
  }, []);

  // Dust particle — tiny dirt fleck
  const dustGeo = useMemo(() => new THREE.SphereGeometry(0.018, 4, 4), []);
  const dustMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#9c7450',
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  }), []);

  useFrame((state) => {
    if (!seedMeshRef.current) return;
    const time = state.clock.getElapsedTime();
    const activeCount = Math.min(seeds.length, MAX_SEEDS);

    for (let i = 0; i < activeCount; i++) {
      const seed = seeds[i];
      const age  = time - seed.timePlanted;

      let y     = 0.022;
      let sx    = 1.0;
      let sy    = 1.0;
      let sz    = 1.0;
      let rotZ  = 0;

      if (age < 0.0) {
        // Not yet active
        dummy.position.set(0, -99, 0);
        dummy.scale.set(0, 0, 0);
      } else if (age < 0.38) {
        // Falling with realistic gravity curve
        const t = age / 0.38;
        y = 0.72 - t * t * (0.72 - 0.022);
        sy = 1.0 + (1 - t) * 0.25; // squash slightly at start
        sx = sz = 1.0 / Math.sqrt(sy);
        rotZ = t * Math.PI * 2.5; // spinning in air
      } else if (age < 0.52) {
        // Bounce 1
        const t = (age - 0.38) / 0.14;
        y = 0.022 + Math.sin(t * Math.PI) * 0.055;
        sy = 1.0 - Math.sin(t * Math.PI) * 0.18;
        sx = sz = 1.0 / Math.sqrt(Math.max(sy, 0.6));
      } else if (age < 0.62) {
        // Settle
        const t = (age - 0.52) / 0.1;
        sy = THREE.MathUtils.lerp(0.88, 1.0, t);
        sx = sz = 1.0;
        y = 0.022;
      } else {
        // Resting
        y = 0.022;
        sy = sx = sz = 1.0;
      }

      dummy.position.set(seed.x, y, seed.z);
      dummy.scale.set(sx, sy, sz);
      dummy.rotation.z = rotZ;
      dummy.updateMatrix();
      seedMeshRef.current.setMatrixAt(i, dummy.matrix);
    }

    // Hide unused
    for (let i = activeCount; i < MAX_SEEDS; i++) {
      dummy.position.set(0, -99, 0);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      seedMeshRef.current.setMatrixAt(i, dummy.matrix);
    }
    seedMeshRef.current.instanceMatrix.needsUpdate = true;

    // Dust particles near recent impact points
    if (dustMeshRef.current) {
      const recentCount = Math.min(seeds.length, MAX_DUST);
      for (let i = 0; i < recentCount; i++) {
        const seed = seeds[seeds.length - 1 - i];
        const age  = time - seed.timePlanted;
        if (age < 0.38 || age > 0.7) {
          dummy.position.set(0, -99, 0);
          dummy.scale.set(0, 0, 0);
        } else {
          const t = (age - 0.38) / 0.32;
          const spread = t * 0.14;
          const angle = i * 1.2;
          dummy.position.set(
            seed.x + Math.cos(angle) * spread,
            0.025 + t * 0.04,
            seed.z + Math.sin(angle) * spread
          );
          const s = (1 - t) * 0.6;
          dummy.scale.set(s, s, s);
          dustMat.opacity = (1 - t) * 0.3;
        }
        dummy.updateMatrix();
        dustMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      for (let i = recentCount; i < MAX_DUST; i++) {
        dummy.position.set(0, -99, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        dustMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      dustMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <instancedMesh ref={seedMeshRef} args={[seedGeo, seedMat, MAX_SEEDS]} castShadow receiveShadow />
      <instancedMesh ref={dustMeshRef} args={[dustGeo, dustMat, MAX_DUST]} />
    </>
  );
}
