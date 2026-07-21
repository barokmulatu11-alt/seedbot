/**
 * @file SeedMarkers.jsx — Photorealistic seeds with gravity, bounce, and dust
 * Seeds are small terracotta shapes that fall, bounce, and settle into furrows.
 * Two separate InstancedMesh objects (maize + wheat) are ALWAYS mounted.
 * Only the active crop mesh is set visible=true.
 * This prevents geometry/material swaps and ref invalidations on crop change.
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useRobotState } from '../simulation/useRobotState.jsx';

const MAX_SEEDS = 3000;
const MAX_DUST  = 40;

export default function SeedMarkers() {
  const { seeds, selectedCrop } = useRobotState();

  // Separate refs for each crop mesh — never remounted, never invalidated
  const maizeMeshRef = useRef();
  const wheatMeshRef = useRef();
  const dustMeshRef  = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Lock geometry/material objects in stable useMemo — built once, reused forever
  const { maizeGeo, maizeMat, wheatGeo, wheatMat } = useMemo(() => {
    // Shared wrinkled organic bump map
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

    // ── MAIZE: wedge / irregular triangle kernel ─────────────────────────────
    const mGeo = new THREE.BoxGeometry(0.035, 0.045, 0.02, 6, 6, 3);
    const mPos = mGeo.attributes.position;
    for (let i = 0; i < mPos.count; i++) {
      let x = mPos.getX(i);
      let y = mPos.getY(i);
      let z = mPos.getZ(i);
      const taper = Math.max(0, Math.min(1, (y + 0.0225) / 0.045));
      x *= (0.3 + 0.7 * Math.pow(taper, 0.5));
      z *= (0.5 + 0.5 * taper);
      z += Math.sin(taper * Math.PI) * 0.005;
      x += (Math.random() - 0.5) * 0.002;
      y += (Math.random() - 0.5) * 0.002;
      z += (Math.random() - 0.5) * 0.002;
      mPos.setXYZ(i, x, y, z);
    }
    mGeo.computeVertexNormals();

    const mMat = new THREE.MeshPhysicalMaterial({
      color: '#e8aa1c',
      roughness: 0.35,
      metalness: 0.0,
      clearcoat: 0.2,
      clearcoatRoughness: 0.4,
      bumpMap: bumpTexture,
      bumpScale: 0.002,
    });

    // ── WHEAT: elongated oval with creased longitudinal groove ───────────────
    const wGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.028, 16, 12, false);
    const wPos = wGeo.attributes.position;
    for (let i = 0; i < wPos.count; i++) {
      let x = wPos.getX(i);
      let y = wPos.getY(i);
      let z = wPos.getZ(i);
      const yNorm = Math.abs(y) / 0.014;
      const taper = Math.max(0, 1 - yNorm * yNorm);
      const pointTaper = 0.15 + 0.85 * taper;
      x *= pointTaper;
      z *= pointTaper;
      x *= 1.15;
      z *= 0.85;
      if (z > 0) {
        const xMax = 0.009 * pointTaper * 1.15;
        const xDistRatio = Math.min(1, Math.abs(x) / (xMax || 1));
        const creaseDepth = 0.0065 * taper * Math.cos(xDistRatio * Math.PI / 2);
        z -= creaseDepth;
        const lobePuff = 0.002 * taper * Math.sin(xDistRatio * Math.PI);
        z += lobePuff;
      }
      x += (Math.random() - 0.5) * 0.0008;
      y += (Math.random() - 0.5) * 0.0008;
      z += (Math.random() - 0.5) * 0.0008;
      wPos.setXYZ(i, x, y, z);
    }
    wGeo.computeVertexNormals();

    const wMat = new THREE.MeshStandardMaterial({
      color: '#cfa270',
      roughness: 0.95,
      metalness: 0.0,
      bumpMap: bumpTexture,
      bumpScale: 0.005,
    });

    return { maizeGeo: mGeo, maizeMat: mMat, wheatGeo: wGeo, wheatMat: wMat };
  }, []); // ← empty deps: built ONCE, never regenerated

  // Dust particle — tiny dirt fleck
  const dustGeo = useMemo(() => new THREE.SphereGeometry(0.018, 4, 4), []);
  const dustMat = useMemo(() => new THREE.MeshBasicMaterial({
    color: '#9c7450',
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  }), []);

  // Lock which mesh ref to use — stable reference throughout the session
  // We read selectedCrop inside useFrame directly for color variation, which is fine.
  // The geometry/material backing the instancedMesh NEVER changes — only visibility.

  useFrame((state) => {
    const isMaize = selectedCrop === 'MAIZE';
    const activeMeshRef = isMaize ? maizeMeshRef : wheatMeshRef;
    const inactiveMeshRef = isMaize ? wheatMeshRef : maizeMeshRef;

    // Ensure correct visibility — toggle without remounting
    if (activeMeshRef.current) activeMeshRef.current.visible = true;
    if (inactiveMeshRef.current) inactiveMeshRef.current.visible = false;

    if (!activeMeshRef.current) return;

    const time = state.clock.getElapsedTime();
    const activeCount = Math.min(seeds.length, MAX_SEEDS);
    const colorObj = new THREE.Color();

    for (let i = 0; i < activeCount; i++) {
      const seed = seeds[i];
      const age  = time - seed.timePlanted;

      // Stable per-seed pseudo-random value based on ID
      const hash = Math.sin(seed.id) * 10000;
      const rand = hash - Math.floor(hash);

      let y  = 0.022;
      let sx = 1.0, sy = 1.0, sz = 1.0;

      if (age < 0.0 || age > 0.5) {
        dummy.position.set(0, -99, 0);
        dummy.scale.set(0, 0, 0);
        dummy.rotation.set(0, 0, 0);
      } else if (age < 0.38) {
        const t = age / 0.38;
        y = 0.72 - t * t * (0.72 - 0.022);
        sy = 1.0 + (1 - t) * 0.25;
        sx = sz = 1.0 / Math.sqrt(sy);
        const rotZ = t * Math.PI * 2.5;
        dummy.rotation.set(rand * Math.PI, rotZ, rand * Math.PI);
      } else if (age < 0.45) {
        const t = (age - 0.38) / 0.07;
        y = 0.022 + Math.sin(t * Math.PI) * 0.055;
        sy = 1.0 - Math.sin(t * Math.PI) * 0.18;
        sx = sz = 1.0 / Math.sqrt(Math.max(sy, 0.6));
        const rotZ = Math.PI * 2.5 + t * Math.PI * 0.5;
        dummy.rotation.set(rand * Math.PI, rotZ, rand * Math.PI);
      } else {
        const t = Math.min(1, (age - 0.45) / 0.05);
        sy = THREE.MathUtils.lerp(0.88, 1.0, t);
        sx = sz = 1.0;
        y = 0.022;
        dummy.rotation.set(
          (rand - 0.5) * 0.2,
          rand * Math.PI * 2,
          (rand - 0.5) * 0.2
        );
      }

      dummy.position.set(seed.x, y, seed.z);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      activeMeshRef.current.setMatrixAt(i, dummy.matrix);

      // Color variation locked to active crop — never bleeds between crops
      if (isMaize) {
        colorObj.setHSL(0.10 + rand * 0.02, 0.85, 0.45 + rand * 0.1);
      } else {
        colorObj.setHSL(0.09 + rand * 0.03, 0.45 + rand * 0.15, 0.42 + rand * 0.12);
      }
      activeMeshRef.current.setColorAt(i, colorObj);
    }

    // Hide unused slots in active mesh
    for (let i = activeCount; i < MAX_SEEDS; i++) {
      dummy.position.set(0, -99, 0);
      dummy.scale.set(0, 0, 0);
      dummy.updateMatrix();
      activeMeshRef.current.setMatrixAt(i, dummy.matrix);
    }
    activeMeshRef.current.instanceMatrix.needsUpdate = true;
    if (activeMeshRef.current.instanceColor) {
      activeMeshRef.current.instanceColor.needsUpdate = true;
    }

    // Clear inactive mesh (hide all slots)
    if (inactiveMeshRef.current) {
      for (let i = 0; i < MAX_SEEDS; i++) {
        dummy.position.set(0, -99, 0);
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        inactiveMeshRef.current.setMatrixAt(i, dummy.matrix);
      }
      inactiveMeshRef.current.instanceMatrix.needsUpdate = true;
    }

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
          const angle  = i * 1.2;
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
      {/* MAIZE InstancedMesh — always mounted, visibility controlled in useFrame */}
      <instancedMesh
        ref={maizeMeshRef}
        args={[maizeGeo, maizeMat, MAX_SEEDS]}
        castShadow
        receiveShadow
        visible={true}
      />
      {/* WHEAT InstancedMesh — always mounted, visibility controlled in useFrame */}
      <instancedMesh
        ref={wheatMeshRef}
        args={[wheatGeo, wheatMat, MAX_SEEDS]}
        castShadow
        receiveShadow
        visible={false}
      />
      {/* Dust impact puffs */}
      <instancedMesh ref={dustMeshRef} args={[dustGeo, dustMat, MAX_DUST]} />
    </>
  );
}
