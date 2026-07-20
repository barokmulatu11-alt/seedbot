/**
 * @file Field.jsx — Photorealistic cultivated farmland
 * Procedurally generated PBR soil, normal-map depth, furrow rows, pebbles, grass tufts.
 * All useFrame/useMemo bugs fixed.
 */

import React, { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Text } from '@react-three/drei';
import Constants from '../simulation/constants.js';
import { useRobotState } from '../simulation/useRobotState.jsx';

// ─── Procedural soil base texture ────────────────────────────────────────────
function buildSoilTexture() {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#4a3020';
  ctx.fillRect(0, 0, size, size);

  const earthColors = ['#3d2410', '#5c3d22', '#6b4c2c', '#3a2818', '#583a24', '#4f3520'];
  for (let i = 0; i < 60; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    const w = 40 + Math.random() * 160, h = 20 + Math.random() * 80;
    ctx.fillStyle = earthColors[Math.floor(Math.random() * earthColors.length)];
    ctx.globalAlpha = 0.15 + Math.random() * 0.3;
    ctx.fillRect(x, y, w, h);
    ctx.globalAlpha = 1;
  }

  const fs = size / 8;
  for (let row = 0; row < 8; row++) {
    const y = row * fs;
    ctx.fillStyle = '#2a1808'; ctx.globalAlpha = 0.85;
    ctx.fillRect(0, y, size, fs * 0.28);
    ctx.fillStyle = '#5e3f26'; ctx.globalAlpha = 0.4;
    ctx.fillRect(0, y + fs * 0.28, size, fs * 0.1);
    ctx.globalAlpha = 1;
  }

  for (let i = 0; i < 8000; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    ctx.beginPath();
    ctx.arc(x, y, Math.random() * 1.5, 0, Math.PI * 2);
    ctx.fillStyle = Math.random() > 0.5 ? '#2a1808' : '#8c6940';
    ctx.globalAlpha = 0.3 + Math.random() * 0.4;
    ctx.fill(); ctx.globalAlpha = 1;
  }

  for (let i = 0; i < 120; i++) {
    const x = Math.random() * size, y = Math.random() * size;
    const w = 2 + Math.random() * 6;
    ctx.beginPath();
    ctx.ellipse(x, y, w, w * 0.7, Math.random() * Math.PI, 0, Math.PI * 2);
    ctx.fillStyle = '#9c8060'; ctx.globalAlpha = 0.55;
    ctx.fill(); ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8); tex.anisotropy = 16;
  return tex;
}

function buildSoilNormalMap() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8080ff'; ctx.fillRect(0, 0, size, size);

  const fs = size / 8;
  for (let row = 0; row < 8; row++) {
    const y = row * fs;
    const g1 = ctx.createLinearGradient(0, y, 0, y + fs * 0.14);
    g1.addColorStop(0, '#a080ff'); g1.addColorStop(1, '#6080ff');
    ctx.fillStyle = g1; ctx.fillRect(0, y, size, fs * 0.14);
    const g2 = ctx.createLinearGradient(0, y + fs * 0.14, 0, y + fs * 0.28);
    g2.addColorStop(0, '#6080ff'); g2.addColorStop(1, '#a080ff');
    ctx.fillStyle = g2; ctx.fillRect(0, y + fs * 0.14, size, fs * 0.14);
  }

  for (let i = 0; i < 3000; i++) {
    const v = 120 + Math.random() * 30;
    ctx.fillStyle = `rgb(${v},${v},255)`;
    ctx.globalAlpha = 0.15;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function buildSoilRoughnessMap() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size; canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d0c0b0'; ctx.fillRect(0, 0, size, size);
  const fs = size / 8;
  for (let row = 0; row < 8; row++) {
    ctx.fillStyle = '#a09080';
    ctx.fillRect(0, row * fs, size, fs * 0.28);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

// ─── Instanced pebbles — initialized via useEffect after mesh mounts ─────────
function PebbleField() {
  const meshRef = useRef();
  const PEBBLE_COUNT = 180;

  useEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < PEBBLE_COUNT; i++) {
      const x = (Math.random() - 0.5) * 26;
      const z = (Math.random() - 0.5) * 26;
      const s = 0.015 + Math.random() * 0.04;
      dummy.position.set(x, s * 0.4, z);
      dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      dummy.scale.set(s, s * 0.55, s * 1.3);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh ref={meshRef} args={[null, null, PEBBLE_COUNT]} castShadow receiveShadow>
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color="#8a7060" roughness={0.88} metalness={0.04} />
    </instancedMesh>
  );
}

// ─── Crop sprouts along furrow lines ─────────────────────────────────────────
function CropSprouts() {
  const meshRef = useRef();
  const COUNT = 390;

  useEffect(() => {
    if (!meshRef.current) return;
    const dummy = new THREE.Object3D();
    const rowsZ = [-11.7, -9.7, -7.7, -5.7, -3.7, -1.7, 0.3, 2.3, 4.3, 6.3, 8.3];
    let idx = 0;
    for (let r = 0; r < rowsZ.length && idx < COUNT; r++) {
      const z = rowsZ[r];
      for (let p = 0; p < 35 && idx < COUNT; p++, idx++) {
        const x = -14 + p * 0.84 + (Math.random() * 0.1 - 0.05);
        const h = 0.06 + Math.random() * 0.09;
        dummy.position.set(x, h * 0.5, z + (Math.random() * 0.1 - 0.05));
        dummy.rotation.set(Math.random() * 0.12 - 0.06, Math.random() * Math.PI, 0);
        dummy.scale.setScalar(0.8 + Math.random() * 0.5);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(idx, dummy.matrix);
      }
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <instancedMesh ref={meshRef} args={[null, null, COUNT]} castShadow>
      <coneGeometry args={[0.025, 0.14, 5]} />
      <meshStandardMaterial
        color="#3d7a2e" roughness={0.75} metalness={0.0}
        emissive="#1a4012" emissiveIntensity={0.08}
      />
    </instancedMesh>
  );
}

// ─── Wind-swaying grass tufts — precomputed positions and scale variations ─────
function GrassTufts() {
  const meshRef = useRef();
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Precompute all static data once (positions, scale offsets, phases)
  const grassData = useMemo(() => {
    const arr = [];
    let attempts = 0;
    while (arr.length < 250 && attempts < 800) {
      attempts++;
      const x = (Math.random() - 0.5) * 58;
      const z = (Math.random() - 0.5) * 58;
      if (Math.abs(x) < 16 && Math.abs(z) < 13) continue; // skip tilling zone
      arr.push({
        x, z,
        phase: Math.random() * Math.PI * 2,
        scaleX: 0.5 + Math.random() * 0.35,
        scaleZ: 0.5 + Math.random() * 0.35,
      });
    }
    return arr;
  }, []);

  const COUNT = grassData.length;

  useFrame((state) => {
    if (!meshRef.current || COUNT === 0) return;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < COUNT; i++) {
      const g = grassData[i];
      const sway = Math.sin(t * 1.4 + g.phase) * 0.06;
      dummy.position.set(g.x, 0.06, g.z);
      dummy.rotation.set(sway, g.phase, 0);
      dummy.scale.set(g.scaleX, 1, g.scaleZ);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  if (COUNT === 0) return null;

  return (
    <instancedMesh ref={meshRef} args={[null, null, COUNT]} castShadow>
      <coneGeometry args={[0.04, 0.22, 3]} />
      <meshStandardMaterial color="#5a8a32" roughness={0.8} side={THREE.DoubleSide} />
    </instancedMesh>
  );
}

// ─── Background hills ─────────────────────────────────────────────────────────
const HILLS = [
  { pos: [-38, -16, -38], r: 30, col: '#2a4820' },
  { pos: [0, -22, -52], r: 38, col: '#304f24' },
  { pos: [42, -16, -34], r: 28, col: '#2b4921' },
  { pos: [-46, -12, 6], r: 24, col: '#3a5e2c' },
  { pos: [48, -14, 12], r: 26, col: '#365829' },
  { pos: [-20, -10, -44], r: 22, col: '#294520' },
  { pos: [22, -10, -46], r: 24, col: '#2f5024' },
];

export default function Field() {
  const { rowSpacing } = useRobotState();
  const soilMap = useMemo(buildSoilTexture, []);
  const soilNormalMap = useMemo(buildSoilNormalMap, []);
  const soilRoughMap = useMemo(buildSoilRoughnessMap, []);

  const stakes = useMemo(() => {
    const b = Constants.FIELD_BOUNDS;
    return [[-b, -b], [b, -b], [-b, b], [b, b]];
  }, []);

  const furrowZ = useMemo(() => {
    const visualRowSpacing = rowSpacing === 70 ? 3.5 : 2.2;
    const gap = visualRowSpacing;
    const numRows = Math.floor(21 / gap) + 1;
    return Array.from({length: numRows}, (_, i) => -10.5 + i * gap);
  }, [rowSpacing]);

  return (
    <group>
      {/* Main cultivated soil ground */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[90, 90, 1, 1]} />
        <meshStandardMaterial
          map={soilMap}
          normalMap={soilNormalMap}
          normalScale={new THREE.Vector2(1.6, 1.6)}
          roughnessMap={soilRoughMap}
          roughness={0.97}
          metalness={0.01}
        />
      </mesh>

      {/* Darker planted row overlays */}
      {furrowZ.map((z, i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, z]} receiveShadow>
          <planeGeometry args={[28, 0.5]} />
          <meshStandardMaterial color="#2d1a0a" roughness={0.99} transparent opacity={0.42} />
        </mesh>
      ))}

      {/* Instanced pebbles */}
      <PebbleField />

      {/* Wind-swaying grass border */}
      <GrassTufts />

      {/* Background rolling hills */}
      {HILLS.map((h, i) => (
        <mesh key={i} position={h.pos} receiveShadow>
          <sphereGeometry args={[h.r, 18, 18]} />
          <meshStandardMaterial color={h.col} roughness={0.95} metalness={0.01} />
        </mesh>
      ))}

      {/* Boundary stakes */}
      {stakes.map((c, i) => (
        <mesh key={i} position={[c[0], 0.3, c[1]]} castShadow>
          <cylinderGeometry args={[0.035, 0.045, 0.65, 8]} />
          <meshStandardMaterial color="#b04010" roughness={0.7} metalness={0.1} />
        </mesh>
      ))}

      {/* Barn complex */}
      <group position={[-20, 0, -20]} rotation={[0, Math.PI / 5, 0]}>
        <mesh castShadow receiveShadow position={[0, 2.0, 0]}>
          <boxGeometry args={[7, 4, 5.5]} />
          <meshStandardMaterial color="#7f1d1d" roughness={0.65} metalness={0.08} />
        </mesh>
        <mesh castShadow position={[-1.9, 4.55, 0]} rotation={[0, 0, Math.PI / 5.5]}>
          <boxGeometry args={[4.0, 0.14, 6.0]} />
          <meshStandardMaterial color="#d4cabb" roughness={0.45} metalness={0.05} />
        </mesh>
        <mesh castShadow position={[1.9, 4.55, 0]} rotation={[0, 0, -Math.PI / 5.5]}>
          <boxGeometry args={[4.0, 0.14, 6.0]} />
          <meshStandardMaterial color="#d4cabb" roughness={0.45} metalness={0.05} />
        </mesh>
        <mesh castShadow position={[0, 1.3, 2.78]}>
          <boxGeometry args={[2.4, 2.6, 0.07]} />
          <meshStandardMaterial color="#f5f3ee" roughness={0.72} />
        </mesh>
        <mesh position={[-0.6, 1.3, 2.82]} rotation={[0, 0, Math.PI / 4]}>
          <boxGeometry args={[0.08, 3.4, 0.015]} />
          <meshStandardMaterial color="#881010" />
        </mesh>

        {/* Beautiful Illuminated Sign */}
        <group position={[0, 3.2, 2.8]}>
          {/* Rustic Wooden Frame */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[4.2, 1.4, 0.08]} />
            <meshStandardMaterial color="#4a2e15" roughness={0.9} />
          </mesh>

          {/* Dark Backing Board */}
          <mesh position={[0, 0, 0.04]}>
            <boxGeometry args={[3.9, 1.1, 0.02]} />
            <meshStandardMaterial color="#111111" roughness={0.4} metalness={0.6} />
          </mesh>

          {/* Glowing Neon-Style Text */}
          <Text
            position={[0, 0.05, 0.06]}
            fontSize={0.6}
            color="#ffffff"
            anchorX="center"
            anchorY="middle"
            outlineWidth={0.03}
            outlineColor="#ea580c"
          >
            67 Barn
          </Text>

          {/* Golden Accent Lighting */}
          <pointLight position={[0, 0, 0.4]} intensity={2.5} distance={6} decay={2} color="#fcd34d" />

          {/* Physical Lamp Fixtures on Top */}
          {[-1.5, 0, 1.5].map((x, i) => (
            <group key={i} position={[x, 0.75, 0.15]} rotation={[Math.PI / 4, 0, 0]}>
              <mesh>
                <cylinderGeometry args={[0.06, 0.1, 0.12, 16]} />
                <meshStandardMaterial color="#333333" metalness={0.8} roughness={0.2} />
              </mesh>
              <mesh position={[0, -0.06, 0]}>
                <sphereGeometry args={[0.05, 16, 16]} />
                <meshBasicMaterial color="#fef08a" />
              </mesh>
            </group>
          ))}
        </group>
        <mesh position={[0.6, 1.3, 2.82]} rotation={[0, 0, -Math.PI / 4]}>
          <boxGeometry args={[0.07, 1.6, 0.01]} />
          <meshBasicMaterial color="#991b1b" />
        </mesh>
        <group position={[-5.0, 0, 0.8]}>
          <mesh castShadow receiveShadow position={[0, 3.6, 0]}>
            <cylinderGeometry args={[1.2, 1.2, 7.2, 16]} />
            <meshStandardMaterial color="#a8a29e" metalness={0.72} roughness={0.28} />
          </mesh>
          <mesh castShadow position={[0, 7.2, 0]}>
            <sphereGeometry args={[1.22, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial color="#78716c" metalness={0.78} roughness={0.22} />
          </mesh>
        </group>
      </group>
    </group>
  );
}
