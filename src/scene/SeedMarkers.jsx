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
  const { seeds, selectedCrop } = useRobotState();
  const seedMeshRef = useRef();
  const dustMeshRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  const { maizeGeo, maizeMat, barleyGeo, barleyMat } = useMemo(() => {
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

    // MAIZE GEO: wedge / irregular triangle
    const mGeo = new THREE.BoxGeometry(0.035, 0.045, 0.02, 6, 6, 3);
    const mPos = mGeo.attributes.position;
    for (let i = 0; i < mPos.count; i++) {
      let x = mPos.getX(i);
      let y = mPos.getY(i);
      let z = mPos.getZ(i);
      // Pinch bottom (y < 0)
      const taper = Math.max(0, Math.min(1, (y + 0.0225) / 0.045)); // 0 at bottom, 1 at top
      x *= (0.3 + 0.7 * Math.pow(taper, 0.5)); // wide top, narrow bottom
      z *= (0.5 + 0.5 * taper);
      
      // slightly curve surfaces
      z += Math.sin(taper * Math.PI) * 0.005; 
      
      // natural imperfections
      x += (Math.random() - 0.5) * 0.002;
      y += (Math.random() - 0.5) * 0.002;
      z += (Math.random() - 0.5) * 0.002;
      
      mPos.setXYZ(i, x, y, z);
    }
    mGeo.computeVertexNormals();

    const mMat = new THREE.MeshPhysicalMaterial({
      color: '#e8aa1c', // Golden yellow with orange tint
      roughness: 0.35, // semi-gloss
      metalness: 0.0,
      clearcoat: 0.2,
      clearcoatRoughness: 0.4,
      bumpMap: bumpTexture, // small natural imperfections
      bumpScale: 0.002,
    });

    // BARLEY GEO: long narrow grain with a ridge
    const bGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.05, 12, 6, false);
    const bPos = bGeo.attributes.position;
    for (let i = 0; i < bPos.count; i++) {
      let x = bPos.getX(i);
      let y = bPos.getY(i);
      let z = bPos.getZ(i);
      
      // Taper ends to make it grain-like
      const yNorm = Math.abs(y) / 0.025; // 0 at center, 1 at tips
      const taper = 1 - Math.pow(Math.min(1, yNorm), 1.5);
      x *= Math.max(0.01, taper);
      z *= Math.max(0.01, taper);
      
      // Subtle ridge (crease) on one side
      if (z > 0 && Math.abs(x) < 0.006) {
        z -= 0.004 * taper; // indent
      }
      
      // tiny texture variations
      x += (Math.random() - 0.5) * 0.001;
      z += (Math.random() - 0.5) * 0.001;

      bPos.setXYZ(i, x, y, z);
    }
    bGeo.computeVertexNormals();

    const bMat = new THREE.MeshStandardMaterial({
      color: '#d4c29c', // light tan
      roughness: 0.95, // dry appearance
      metalness: 0.0,
      bumpMap: bumpTexture,
      bumpScale: 0.004,
    });

    return { maizeGeo: mGeo, maizeMat: mMat, barleyGeo: bGeo, barleyMat: bMat };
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

      if (age < 0.0 || age > 0.5) {
        // Not yet active or covered by soil
        dummy.position.set(0, -99, 0);
        dummy.scale.set(0, 0, 0);
      } else if (age < 0.38) {
        // Falling with realistic gravity curve
        const t = age / 0.38;
        y = 0.72 - t * t * (0.72 - 0.022);
        sy = 1.0 + (1 - t) * 0.25; // squash slightly at start
        sx = sz = 1.0 / Math.sqrt(sy);
        rotZ = t * Math.PI * 2.5; // spinning in air
      } else if (age < 0.45) {
        // Bounce 1
        const t = (age - 0.38) / 0.07;
        y = 0.022 + Math.sin(t * Math.PI) * 0.055;
        sy = 1.0 - Math.sin(t * Math.PI) * 0.18;
        sx = sz = 1.0 / Math.sqrt(Math.max(sy, 0.6));
      } else {
        // Settle / resting briefly
        const t = Math.min(1, (age - 0.45) / 0.05);
        sy = THREE.MathUtils.lerp(0.88, 1.0, t);
        sx = sz = 1.0;
        y = 0.022;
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
      <instancedMesh ref={seedMeshRef} args={[selectedCrop === 'MAIZE' ? maizeGeo : barleyGeo, selectedCrop === 'MAIZE' ? maizeMat : barleyMat, MAX_SEEDS]} castShadow receiveShadow />
      <instancedMesh ref={dustMeshRef} args={[dustGeo, dustMat, MAX_DUST]} />
    </>
  );
}
