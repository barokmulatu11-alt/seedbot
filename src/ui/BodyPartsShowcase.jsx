/**
 * @file BodyPartsShowcase.jsx — Photorealistic PBR Parts Viewer
 * Studio lighting with ACES filmic tone mapping matching the main simulation scene.
 * All models upgraded to MeshPhysicalMaterial with clearcoat, roughness, and metalness.
 */

import React, { useState, useRef, useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Environment, Sky } from '@react-three/drei';
import * as THREE from 'three';

// ─── Shared PBR material helpers ────────────────────────────────────────────
const mat = {
  pcbGreen:    () => new THREE.MeshPhysicalMaterial({ color: '#1a5c2e', roughness: 0.55, metalness: 0.1, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
  pcbBlue:     () => new THREE.MeshPhysicalMaterial({ color: '#1e3a8a', roughness: 0.5,  metalness: 0.1, clearcoat: 0.35 }),
  pcbRed:      () => new THREE.MeshPhysicalMaterial({ color: '#7f1d1d', roughness: 0.52, metalness: 0.12, clearcoat: 0.25 }),
  icBlack:     () => new THREE.MeshStandardMaterial({ color: '#1a1a1a', roughness: 0.75, metalness: 0.05 }),
  brushedAl:   () => new THREE.MeshStandardMaterial({ color: '#b0aaa0', roughness: 0.22, metalness: 0.90 }),
  stainless:   () => new THREE.MeshStandardMaterial({ color: '#d0ccc5', roughness: 0.18, metalness: 0.92 }),
  rubber:      () => new THREE.MeshStandardMaterial({ color: '#191510', roughness: 0.97, metalness: 0.0  }),
  absMatte:    () => new THREE.MeshPhysicalMaterial({ color: '#4e5560', roughness: 0.72, metalness: 0.15, clearcoat: 0.1 }),
  absOrange:   () => new THREE.MeshPhysicalMaterial({ color: '#c94f00', roughness: 0.38, metalness: 0.05, clearcoat: 0.45 }),
  absYellow:   () => new THREE.MeshPhysicalMaterial({ color: '#d97706', roughness: 0.45, metalness: 0.05, clearcoat: 0.3 }),
  transBlue:   () => new THREE.MeshPhysicalMaterial({ color: '#0284c7', roughness: 0.35, metalness: 0.05, transmission: 0.35, transparent: true, opacity: 0.88 }),
  goldTrace:   () => new THREE.MeshStandardMaterial({ color: '#c9960a', roughness: 0.28, metalness: 0.88 }),
  whitePlastic:() => new THREE.MeshStandardMaterial({ color: '#f2ede8', roughness: 0.62, metalness: 0.02 }),
  darkPlastic: () => new THREE.MeshStandardMaterial({ color: '#0e1014', roughness: 0.82, metalness: 0.06 }),
  greenTerm:   () => new THREE.MeshPhysicalMaterial({ color: '#166534', roughness: 0.55, metalness: 0.05, clearcoat: 0.2 }),
  battery18650:() => new THREE.MeshPhysicalMaterial({ color: '#1e40af', roughness: 0.5,  metalness: 0.25, clearcoat: 0.2 }),
  headlightLens:()=> new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, metalness: 0.0, transmission: 0.55, transparent: true, emissive: '#fffbe8', emissiveIntensity: 1.2 }),
  cageSteel:   () => new THREE.MeshStandardMaterial({ color: '#444c56', roughness: 0.35, metalness: 0.85 }),
};

// Shared slow spin + gentle float
function useSpinFloat(speed = 0.35) {
  const ref = useRef();
  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.y += delta * speed;
    ref.current.position.y = Math.sin(state.clock.getElapsedTime() * 0.9) * 0.04;
  });
  return ref;
}

// Pin header row
function PinRow({ position, count = 6, spacing = 0.065, axis = 'x' }) {
  const pins = Array.from({ length: count }, (_, i) => i);
  return (
    <group position={position}>
      {pins.map(i => {
        const offset = (i - (count - 1) / 2) * spacing;
        return (
          <mesh key={i} position={axis === 'x' ? [offset, 0, 0] : [0, 0, offset]}>
            <cylinderGeometry args={[0.008, 0.008, 0.055, 6]} />
            <meshStandardMaterial color="#d4c94a" metalness={0.9} roughness={0.18} />
          </mesh>
        );
      })}
    </group>
  );
}

// ─── Arduino Uno ─────────────────────────────────────────────────────────────
function ArduinoUnoModel() {
  const ref = useSpinFloat(0.35);
  const pcb = useMemo(() => mat.pcbGreen(), []);
  const ic  = useMemo(() => mat.icBlack(),  []);
  const al  = useMemo(() => mat.brushedAl(),[]);

  return (
    <group ref={ref} scale={[2.8, 2.8, 2.8]}>
      {/* PCB Board */}
      <mesh castShadow receiveShadow material={pcb}>
        <boxGeometry args={[0.9, 0.032, 0.6]} />
      </mesh>
      {/* Gold trace lines across board */}
      {[-0.15, 0, 0.15].map((z, i) => (
        <mesh key={i} position={[0, 0.018, z]} material={useMemo(() => mat.goldTrace(), [])}>
          <boxGeometry args={[0.8, 0.003, 0.01]} />
        </mesh>
      ))}
      {/* ATmega328P IC */}
      <mesh position={[0.12, 0.032, 0.05]} material={ic} castShadow>
        <boxGeometry args={[0.32, 0.028, 0.28]} />
      </mesh>
      {/* IC pin rows */}
      <PinRow position={[-0.04, 0.025, 0.2]}  count={8} spacing={0.038} axis="x" />
      <PinRow position={[-0.04, 0.025, -0.09]} count={8} spacing={0.038} axis="x" />
      {/* Crystal oscillator */}
      <mesh position={[0.28, 0.036, 0.05]}>
        <cylinderGeometry args={[0.02, 0.02, 0.04, 10]} />
        <meshStandardMaterial color="#c0c0b8" metalness={0.7} roughness={0.35} />
      </mesh>
      {/* USB-B port */}
      <mesh position={[-0.38, 0.055, 0.2]} material={al} castShadow>
        <boxGeometry args={[0.18, 0.08, 0.14]} />
      </mesh>
      {/* Power jack */}
      <mesh position={[-0.38, 0.06, -0.18]} material={useMemo(() => mat.darkPlastic(), [])}>
        <boxGeometry args={[0.2, 0.10, 0.15]} />
      </mesh>
      {/* Digital pin header */}
      <PinRow position={[0.05, 0.04, 0.275]} count={14} spacing={0.048} axis="x" />
      {/* Analog pin header */}
      <PinRow position={[0.08, 0.04, -0.275]} count={6} spacing={0.048} axis="x" />
      {/* Green power LED */}
      <mesh position={[-0.18, 0.038, 0.26]}>
        <sphereGeometry args={[0.014, 8, 8]} />
        <meshStandardMaterial color="#22c55e" emissive="#16a34a" emissiveIntensity={2.5} />
      </mesh>
      {/* Capacitors */}
      {[[-0.14, -0.12],[-0.28, -0.12]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.052, z]}>
          <cylinderGeometry args={[0.032, 0.032, 0.072, 10]} />
          <meshStandardMaterial color="#c8c0a0" metalness={0.65} roughness={0.28} />
        </mesh>
      ))}
      {/* Voltage regulator */}
      <mesh position={[-0.22, 0.05, 0.07]}>
        <boxGeometry args={[0.06, 0.065, 0.11]} />
        <meshStandardMaterial color="#2a2a2a" roughness={0.7} />
      </mesh>
    </group>
  );
}

// ─── HC-05 Bluetooth Module ───────────────────────────────────────────────────
function BluetoothModel() {
  const ref = useSpinFloat(0.38);
  return (
    <group ref={ref} scale={[4.0, 4.0, 4.0]}>
      {/* Main board */}
      <mesh castShadow receiveShadow material={useMemo(() => mat.pcbBlue(), [])}>
        <boxGeometry args={[0.52, 0.024, 0.27]} />
      </mesh>
      {/* RF module (silver box) */}
      <mesh position={[-0.06, 0.025, 0.0]}>
        <boxGeometry args={[0.28, 0.038, 0.24]} />
        <meshStandardMaterial color="#c8c8c0" metalness={0.75} roughness={0.22} />
      </mesh>
      {/* Chip on RF module */}
      <mesh position={[-0.06, 0.046, 0.0]}>
        <boxGeometry args={[0.12, 0.012, 0.10]} />
        <meshStandardMaterial color="#111" roughness={0.8} />
      </mesh>
      {/* PCB trace antenna (zigzag impression) */}
      {[-0.05, 0, 0.05].map((z, i) => (
        <mesh key={i} position={[-0.21, 0.015, z]}>
          <boxGeometry args={[0.06, 0.005, 0.015]} />
          <meshStandardMaterial color="#c9960a" metalness={0.88} roughness={0.28} />
        </mesh>
      ))}
      {/* Pin headers */}
      <PinRow position={[0.22, 0.01, 0.0]} count={6} spacing={0.038} axis="z" />
      {/* Blue link LED */}
      <mesh position={[0.08, 0.026, 0.1]}>
        <sphereGeometry args={[0.014, 8, 8]} />
        <meshStandardMaterial color="#3b82f6" emissive="#1d4ed8" emissiveIntensity={3.0} />
      </mesh>
    </group>
  );
}

// ─── L298N Motor Driver ───────────────────────────────────────────────────────
function MotorDriverModel() {
  const ref = useSpinFloat(0.32);
  return (
    <group ref={ref} scale={[3.0, 3.0, 3.0]}>
      {/* Red PCB */}
      <mesh castShadow receiveShadow material={useMemo(() => mat.pcbRed(), [])}>
        <boxGeometry args={[0.75, 0.03, 0.75]} />
      </mesh>
      {/* L298N IC (large black package) */}
      <mesh position={[0.02, 0.04, 0.02]}>
        <boxGeometry args={[0.32, 0.055, 0.38]} />
        <meshStandardMaterial color="#111" roughness={0.7} />
      </mesh>
      {/* Heatsink */}
      <mesh position={[0.02, 0.17, 0.02]} material={useMemo(() => mat.brushedAl(), [])}>
        <boxGeometry args={[0.42, 0.22, 0.14]} />
      </mesh>
      {/* Heatsink fins */}
      {[-0.14,-0.07,0,0.07,0.14].map((x, i) => (
        <mesh key={i} position={[x + 0.02, 0.17, 0.1]}>
          <boxGeometry args={[0.022, 0.22, 0.06]} />
          <meshStandardMaterial color="#8a8880" metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
      {/* Green screw terminals */}
      {[[-0.26, 0.07, 0.25],[0.26, 0.07, 0.25],[-0.26, 0.07, -0.28],[0.26, 0.07, -0.28]].map(([x,y,z], i) => (
        <mesh key={i} position={[x,y,z]} material={useMemo(() => mat.greenTerm(), [])}>
          <boxGeometry args={[0.15, 0.11, 0.15]} />
        </mesh>
      ))}
      {/* 5V regulator */}
      <mesh position={[-0.3, 0.05, -0.05]}>
        <boxGeometry args={[0.06, 0.08, 0.1]} />
        <meshStandardMaterial color="#1a1a1a" roughness={0.75} />
      </mesh>
      {/* Enable jumpers */}
      {[0.06, -0.06].map((z, i) => (
        <mesh key={i} position={[0.3, 0.05, z]}>
          <boxGeometry args={[0.04, 0.06, 0.04]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.5} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

// ─── BO DC Gear Motor ─────────────────────────────────────────────────────────
function BoMotorModel() {
  const ref = useSpinFloat(0.38);
  const shaftRef = useRef();
  useFrame((state) => {
    if (shaftRef.current) shaftRef.current.rotation.x = state.clock.getElapsedTime() * 5;
  });
  return (
    <group ref={ref} scale={[3.2, 3.2, 3.2]}>
      {/* Yellow gearbox housing */}
      <mesh castShadow receiveShadow material={useMemo(() => mat.absYellow(), [])}>
        <boxGeometry args={[0.66, 0.34, 0.30]} />
      </mesh>
      {/* Side panel detail */}
      <mesh position={[0, 0, 0.152]}>
        <boxGeometry args={[0.62, 0.30, 0.008]} />
        <meshStandardMaterial color="#b45309" roughness={0.45} />
      </mesh>
      {/* Metal DC motor cylinder */}
      <mesh position={[-0.46, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow material={useMemo(() => mat.brushedAl(), [])}>
        <cylinderGeometry args={[0.12, 0.12, 0.26, 14]} />
      </mesh>
      {/* Motor end cap */}
      <mesh position={[-0.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.12, 0.12, 0.02, 14]} />
        <meshStandardMaterial color="#6b7280" roughness={0.6} metalness={0.5} />
      </mesh>
      {/* Output shaft (spinning) */}
      <group ref={shaftRef} position={[0.36, 0, 0.18]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.038, 0.038, 0.18, 8]} />
          <meshStandardMaterial color="#f0ece5" roughness={0.6} metalness={0.1} />
        </mesh>
        {/* D-shaft flat */}
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0.034, 0, 0]}>
          <boxGeometry args={[0.008, 0.08, 0.18]} />
          <meshStandardMaterial color="#d0ccc5" roughness={0.5} metalness={0.2} />
        </mesh>
      </group>
      {/* Wire leads */}
      {[[-0.05, 0.12], [0.05, 0.12]].map(([x, z], i) => (
        <mesh key={i} position={[-0.46, 0.0, z]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.22, 5]} />
          <meshStandardMaterial color={i === 0 ? '#dc2626' : '#1a1a1a'} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Wheel ────────────────────────────────────────────────────────────────────
function WheelModel() {
  const ref = useRef();

  // ── Lathe-profile tire geometry — mirrors the 3D sim exactly ──────────────
  const tireMeshGeo = useMemo(() => {
    const points = [];
    const addPt = (r, y) => points.push(new THREE.Vector2(r, y));

    addPt(0.152, -0.140);
    addPt(0.155, -0.135);
    addPt(0.158, -0.115);
    addPt(0.178, -0.086);
    addPt(0.218, -0.038);
    addPt(0.255,  0.000);
    addPt(0.284,  0.044);
    addPt(0.306,  0.080);
    addPt(0.317,  0.110);
    addPt(0.320,  0.128);
    addPt(0.320,  0.138);

    const mirrored = [];
    for (let i = points.length - 1; i >= 0; i--) {
      mirrored.push(new THREE.Vector2(points[i].x, -points[i].y));
    }
    return new THREE.LatheGeometry([...points, ...mirrored], 48);
  }, []);

  // ── Rubber grain roughness texture ────────────────────────────────────────
  const tireRoughTex = useMemo(() => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#888';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 3000; i++) {
      const gv = 120 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgb(${gv},${gv},${gv})`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 0.5 + Math.random() * 1.5, 0.5 + Math.random() * 1.5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    return tex;
  }, []);

  // ── Dry soil/dust color variation texture ─────────────────────────────────
  const tireDustTex = useMemo(() => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0e0d0c';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 60; i++) {
      const alpha = 0.15 + Math.random() * 0.25;
      ctx.beginPath();
      ctx.arc(Math.random() * size, Math.random() * size, 1 + Math.random() * 4, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(120,90,55,${alpha.toFixed(2)})`;
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(60,50,40,0.3)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 20; i++) {
      const sx = Math.random() * size; const sy = Math.random() * size;
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 30, sy + (Math.random() - 0.5) * 5);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }, []);

  // ── Deep black rubber material ────────────────────────────────────────────
  const tireMat = useMemo(() => {
    const m = new THREE.MeshPhysicalMaterial({
      color: '#111210',
      roughness: 0.96,
      metalness: 0.00,
      clearcoat: 0.0,
    });
    m.roughnessMap = tireRoughTex;
    m.map = tireDustTex;
    return m;
  }, [tireRoughTex, tireDustTex]);

  // ── Dark anodized rim material — same as 3D sim ───────────────────────────
  const rimMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#1e2530',
    roughness: 0.30,
    metalness: 0.88,
  }), []);

  // ── Steel bolt material ───────────────────────────────────────────────────
  const boltMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#6a6a60',
    roughness: 0.20,
    metalness: 0.95,
  }), []);

  useFrame((state, delta) => {
    if (!ref.current) return;
    ref.current.rotation.x += delta * 0.6;
    ref.current.rotation.y += delta * 0.2;
    ref.current.position.y = Math.sin(state.clock.getElapsedTime() * 0.9) * 0.04;
  });

  const NUM_BOLTS = 5;
  const bolts = Array.from({ length: NUM_BOLTS }, (_, i) => i);
  // Show bolts on the front face (+Z after X-rotation = local +Z = viewer side)
  const boltFaceZ = 0.148;

  return (
    <group ref={ref} scale={[2.6, 2.6, 2.6]}>

      {/* ── Tire body — lathe profile, same as 3D sim ── */}
      <mesh castShadow receiveShadow geometry={tireMeshGeo} material={tireMat} rotation={[Math.PI / 2, 0, 0]} />

      {/* ── 12 V-shaped tread lugs ── */}
      {Array.from({ length: 12 }, (_, i) => {
        const theta = (i / 12) * Math.PI * 2;
        const lugR  = 0.324;
        const px = lugR * Math.cos(theta);
        const py = lugR * Math.sin(theta);
        const LUG_W = 0.055;
        const LUG_H = 0.028;
        const WING_L = 0.108;
        const V_ANGLE = Math.PI / 9;
        return (
          <group key={i} position={[px, py, 0]} rotation={[0, 0, theta]}>
            <mesh castShadow material={tireMat} position={[0, 0, -(WING_L / 2 + 0.008)]} rotation={[V_ANGLE, 0, 0]}>
              <boxGeometry args={[LUG_W, LUG_H, WING_L]} />
            </mesh>
            <mesh castShadow material={tireMat} position={[0, 0,  (WING_L / 2 + 0.008)]} rotation={[-V_ANGLE, 0, 0]}>
              <boxGeometry args={[LUG_W, LUG_H, WING_L]} />
            </mesh>
          </group>
        );
      })}

      {/* ── Rim barrel ── */}
      <mesh castShadow rotation={[Math.PI / 2, 0, 0]} material={rimMat}>
        <cylinderGeometry args={[0.152, 0.152, 0.27, 32]} />
      </mesh>

      {/* ── Dish face (recessed hub) ── */}
      <mesh castShadow position={[0, 0, boltFaceZ * 0.6]} rotation={[Math.PI / 2, 0, 0]} material={rimMat}>
        <cylinderGeometry args={[0.105, 0.105, 0.03, 24]} />
      </mesh>

      {/* ── Center hub boss ── */}
      <mesh position={[0, 0, boltFaceZ]} rotation={[Math.PI / 2, 0, 0]} material={rimMat}>
        <cylinderGeometry args={[0.036, 0.036, 0.014, 16]} />
      </mesh>

      {/* ── 5 hex bolt studs ── */}
      {bolts.map((bIdx) => {
        const bAngle = (bIdx * Math.PI * 2) / NUM_BOLTS;
        return (
          <mesh key={bIdx}
            position={[0.105 * Math.cos(bAngle), 0.105 * Math.sin(bAngle), boltFaceZ]}
            rotation={[Math.PI / 2, 0, bAngle]}
            material={boltMat}
          >
            <cylinderGeometry args={[0.011, 0.011, 0.020, 6]} />
          </mesh>
        );
      })}

    </group>
  );
}

// ─── SG90 Servo ───────────────────────────────────────────────────────────────
function ServoModel() {
  const ref = useSpinFloat(0.38);
  const hornRef = useRef();
  useFrame((state) => {
    if (hornRef.current) hornRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 1.5) * 0.8;
  });
  return (
    <group ref={ref} scale={[4.5, 4.5, 4.5]}>
      {/* Translucent blue body */}
      <mesh castShadow receiveShadow material={useMemo(() => mat.transBlue(), [])}>
        <boxGeometry args={[0.30, 0.33, 0.165]} />
      </mesh>
      {/* Mounting tabs */}
      <mesh position={[0, 0.125, 0]} material={useMemo(() => mat.transBlue(), [])}>
        <boxGeometry args={[0.48, 0.04, 0.165]} />
      </mesh>
      {/* PCB inside (visible through body) */}
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[0.25, 0.008, 0.14]} />
        <meshStandardMaterial color="#155e2c" roughness={0.5} transparent opacity={0.6} />
      </mesh>
      {/* Gear hub top */}
      <mesh position={[0.05, 0.21, 0]} castShadow material={useMemo(() => mat.darkPlastic(), [])}>
        <cylinderGeometry args={[0.055, 0.055, 0.072, 14]} />
      </mesh>
      {/* Servo horn (animated) */}
      <group ref={hornRef} position={[0.05, 0.255, 0]}>
        <mesh material={useMemo(() => mat.whitePlastic(), [])}>
          <boxGeometry args={[0.22, 0.022, 0.06]} />
        </mesh>
        {/* Horn end hole */}
        <mesh position={[0.1, 0, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.025, 6]} />
          <meshStandardMaterial color="#888" metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
      {/* 3-wire cable */}
      {[['#dc2626', -0.055],['#e8e8e8', 0],['#111', 0.055]].map(([color, z], i) => (
        <mesh key={i} position={[-0.16, -0.14, z]}>
          <cylinderGeometry args={[0.009, 0.009, 0.10, 5]} />
          <meshStandardMaterial color={color} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// ─── 18650 Li-ion Battery Pack ────────────────────────────────────────────────
function BatteryPackModel() {
  const ref = useSpinFloat(0.35);
  return (
    <group ref={ref} scale={[2.6, 2.6, 2.6]}>
      {/* Two 18650 cells */}
      {[-0.14, 0.14].map((x, i) => (
        <group key={i} position={[x, 0, 0]}>
          <mesh castShadow material={useMemo(() => mat.battery18650(), [])}>
            <cylinderGeometry args={[0.12, 0.12, 0.76, 14]} />
          </mesh>
          {/* Positive terminal */}
          <mesh position={[0, 0.39, 0]}>
            <cylinderGeometry args={[0.04, 0.04, 0.02, 10]} />
            <meshStandardMaterial color="#d0ccc5" metalness={0.9} roughness={0.15} />
          </mesh>
          {/* Negative terminal (flat) */}
          <mesh position={[0, -0.38, 0]}>
            <cylinderGeometry args={[0.12, 0.12, 0.003, 14]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.2} />
          </mesh>
          {/* Label ring */}
          <mesh position={[0, 0, 0]}>
            <cylinderGeometry args={[0.121, 0.121, 0.60, 14]} />
            <meshStandardMaterial color="#1e3a8a" roughness={0.6} transparent opacity={0.4} />
          </mesh>
        </group>
      ))}
      {/* Connector joining cells */}
      <mesh position={[0, 0.36, 0]}>
        <boxGeometry args={[0.32, 0.025, 0.1]} />
        <meshStandardMaterial color="#d4a017" metalness={0.85} roughness={0.2} />
      </mesh>
      {/* JST connector */}
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[0.1, 0.05, 0.08]} />
        <meshStandardMaterial color="#e8e8e8" roughness={0.6} />
      </mesh>
    </group>
  );
}

// ─── 9V Battery ───────────────────────────────────────────────────────────────
function NineVoltBatteryModel() {
  const ref = useSpinFloat(0.35);
  return (
    <group ref={ref} scale={[2.8, 2.8, 2.8]}>
      {/* Steel casing */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[0.40, 0.60, 0.28]} />
        <meshStandardMaterial color="#2c3444" metalness={0.72} roughness={0.28} />
      </mesh>
      {/* Label */}
      <mesh position={[0, 0, 0.142]}>
        <boxGeometry args={[0.38, 0.52, 0.005]} />
        <meshStandardMaterial color="#1e3a5f" roughness={0.7} />
      </mesh>
      {/* Label text stripe */}
      <mesh position={[0, 0.08, 0.145]}>
        <boxGeometry args={[0.32, 0.10, 0.002]} />
        <meshStandardMaterial color="#d97706" roughness={0.5} metalness={0.3} />
      </mesh>
      {/* Snap terminals */}
      <mesh position={[-0.10, 0.33, 0]}>
        <cylinderGeometry args={[0.044, 0.044, 0.055, 10]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.90} roughness={0.12} />
      </mesh>
      <mesh position={[0.10, 0.33, 0]}>
        <cylinderGeometry args={[0.054, 0.054, 0.052, 10]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.90} roughness={0.12} />
      </mesh>
      {/* Terminal caps */}
      <mesh position={[-0.10, 0.36, 0]}>
        <sphereGeometry args={[0.044, 10, 10, 0, Math.PI*2, 0, Math.PI/2]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.15} />
      </mesh>
      <mesh position={[0.10, 0.36, 0]}>
        <sphereGeometry args={[0.054, 10, 10, 0, Math.PI*2, 0, Math.PI/2]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.85} roughness={0.15} />
      </mesh>
    </group>
  );
}

// ─── Acrylic/Plywood Chassis Frame ────────────────────────────────────────────
function ChassisModel() {
  const ref = useSpinFloat(0.28);
  return (
    <group ref={ref} scale={[1.9, 1.9, 1.9]}>
      {/* Bottom plate — translucent acrylic */}
      <mesh castShadow receiveShadow position={[0, -0.22, 0]}>
        <boxGeometry args={[1.2, 0.034, 0.82]} />
        <meshPhysicalMaterial color="#4a90c0" roughness={0.15} metalness={0.0} transmission={0.42} transparent opacity={0.75} clearcoat={0.8} clearcoatRoughness={0.1} />
      </mesh>
      {/* Top plate */}
      <mesh castShadow receiveShadow position={[0, 0.22, 0]}>
        <boxGeometry args={[1.05, 0.034, 0.82]} />
        <meshPhysicalMaterial color="#4a90c0" roughness={0.15} metalness={0.0} transmission={0.42} transparent opacity={0.75} clearcoat={0.8} clearcoatRoughness={0.1} />
      </mesh>
      {/* Mounting holes */}
      {[[-0.46,-0.36],[-0.46,0.36],[0.46,-0.36],[0.46,0.36]].map(([x,z],i) => (
        <mesh key={i} position={[x, 0, z]}>
          <cylinderGeometry args={[0.028, 0.028, 0.46, 8]} />
          <meshStandardMaterial color="#c9960a" metalness={0.85} roughness={0.2} />
        </mesh>
      ))}
      {/* M3 standoff spacers */}
      {[[-0.2,0],[0.2,0]].map(([x,z],i) => (
        <mesh key={i} position={[x, 0, z]}>
          <cylinderGeometry args={[0.04, 0.04, 0.46, 8]} />
          <meshStandardMaterial color="#a0a090" metalness={0.75} roughness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

// ─── M3 Bolt / Standoff ───────────────────────────────────────────────────────
function HardwareModel() {
  const ref = useSpinFloat(0.45);
  const ss  = useMemo(() => mat.stainless(), []);
  return (
    <group ref={ref} scale={[4.0, 4.0, 4.0]}>
      {/* Hex bolt head */}
      <mesh position={[0, 0.16, 0]} castShadow material={ss}>
        <cylinderGeometry args={[0.08, 0.08, 0.045, 6]} />
      </mesh>
      {/* Phillips drive recess */}
      <mesh position={[0, 0.188, 0]}>
        <boxGeometry args={[0.06, 0.01, 0.01]} />
        <meshStandardMaterial color="#888" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.188, 0]} rotation={[0, Math.PI/2, 0]}>
        <boxGeometry args={[0.06, 0.01, 0.01]} />
        <meshStandardMaterial color="#888" metalness={0.5} roughness={0.4} />
      </mesh>
      {/* Shank */}
      <mesh position={[0, 0.025, 0]} castShadow material={ss}>
        <cylinderGeometry args={[0.038, 0.038, 0.28, 10]} />
      </mesh>
      {/* Nut */}
      <mesh position={[0, -0.1, 0]} material={ss}>
        <cylinderGeometry args={[0.075, 0.075, 0.042, 6]} />
      </mesh>
      {/* Standoff */}
      <mesh position={[0.25, 0, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 0.35, 8]} />
        <meshStandardMaterial color="#9ca3a8" metalness={0.8} roughness={0.28} />
      </mesh>
    </group>
  );
}

// ─── Wedge Chassis Casing ─────────────────────────────────────────────────────
function WedgeChassisModel() {
  const ref = useSpinFloat(0.32);
  const body = useMemo(() => mat.absMatte(), []);
  const acc  = useMemo(() => mat.absOrange(), []);
  return (
    <group ref={ref} scale={[1.9, 1.9, 1.9]}>
      <mesh castShadow receiveShadow material={body}>
        <boxGeometry args={[1.1, 0.30, 0.84]} />
      </mesh>
      <mesh castShadow position={[0.48, -0.03, 0]} rotation={[0, 0, -Math.PI / 12]} material={body}>
        <boxGeometry args={[0.44, 0.25, 0.84]} />
      </mesh>
      <mesh castShadow position={[-0.42, 0.15, 0]} material={body}>
        <boxGeometry args={[0.5, 0.17, 0.76]} />
      </mesh>
      {/* Orange accent strip */}
      <mesh position={[0.02, -0.15, 0]} material={acc}>
        <boxGeometry args={[1.0, 0.026, 0.86]} />
      </mesh>
      {/* Bumper */}
      <mesh position={[0.66, -0.03, 0]} rotation={[0, 0, -Math.PI / 12]} material={useMemo(() => mat.darkPlastic(), [])}>
        <boxGeometry args={[0.06, 0.17, 0.74]} />
      </mesh>
      {/* Screw bosses */}
      {[[-0.4, 0.38],[-0.4,-0.38],[0.3, 0.38],[0.3,-0.38]].map(([x,z],i) => (
        <mesh key={i} position={[x, -0.14, z]}>
          <cylinderGeometry args={[0.05, 0.05, 0.04, 8]} />
          <meshStandardMaterial color="#3a3f48" roughness={0.7} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Seed Hopper ─────────────────────────────────────────────────────────────
function SeedHopperModel() {
  const ref = useSpinFloat(0.36);
  return (
    <group ref={ref} scale={[2.6, 2.6, 2.6]}>
      {/* ABS funnel body */}
      <mesh castShadow material={useMemo(() => mat.absMatte(), [])}>
        <cylinderGeometry args={[0.28, 0.16, 0.48, 18]} />
      </mesh>
      {/* Translucent see-through side window */}
      <mesh position={[0.245, 0, 0]}>
        <boxGeometry args={[0.012, 0.36, 0.05]} />
        <meshStandardMaterial color="#ff6b1a" emissive="#d35400" emissiveIntensity={1.8} transparent opacity={0.82} />
      </mesh>
      {/* Orange top rim torus */}
      <mesh position={[0, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.272, 0.02, 10, 28]} />
        <meshPhysicalMaterial color="#c94f00" roughness={0.35} clearcoat={0.45} />
      </mesh>
      {/* Seeds inside (visible through window) */}
      {Array.from({length:12}).map((_,i)=>{
        const a = (i/12)*Math.PI*2, r = 0.1 + Math.random()*0.06;
        return (
          <mesh key={i} position={[r*Math.cos(a), -0.05 + Math.random()*0.12, r*Math.sin(a)]}>
            <sphereGeometry args={[0.025, 6, 6]} />
            <meshStandardMaterial color="#c8702a" roughness={0.65} />
          </mesh>
        );
      })}
      {/* Bottom nozzle outlet */}
      <mesh position={[0, -0.28, 0]}>
        <cylinderGeometry args={[0.06, 0.10, 0.12, 12]} />
        <meshStandardMaterial color="#2a2d32" roughness={0.8} />
      </mesh>
    </group>
  );
}

// ─── OLED Display ─────────────────────────────────────────────────────────────
function OledDisplayModel() {
  const ref = useSpinFloat(0.36);
  // Animated scanline brightness
  const scanRef = useRef();
  useFrame((state) => {
    if (scanRef.current) {
      scanRef.current.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(state.clock.getElapsedTime() * 4);
    }
  });
  return (
    <group ref={ref} scale={[3.5, 3.5, 3.5]}>
      {/* Bezel */}
      <mesh castShadow material={useMemo(() => mat.darkPlastic(), [])}>
        <boxGeometry args={[0.068, 0.24, 0.46]} />
      </mesh>
      {/* Screen emissive glow behind glass */}
      <mesh position={[0.03, 0, 0]}>
        <boxGeometry args={[0.002, 0.20, 0.42]} />
        <meshBasicMaterial color="#001030" transparent opacity={0.9} />
      </mesh>
      {/* Screen surface */}
      <mesh position={[0.034, 0, 0]} rotation={[0, Math.PI/2, 0]}>
        <planeGeometry args={[0.44, 0.21]} />
        <meshStandardMaterial color="#000010" emissive="#10b981" emissiveIntensity={0.22} roughness={0.04} metalness={0.0} />
      </mesh>
      {/* Active scan rows */}
      {[0.06, 0.0, -0.06].map((y, i) => (
        <mesh key={i} ref={i === 0 ? scanRef : null} position={[0.034, y, 0]} rotation={[0, Math.PI/2, 0]}>
          <planeGeometry args={[0.38, 0.04]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.6} transparent opacity={0.5} />
        </mesh>
      ))}
      {/* Orange border */}
      <mesh position={[0.036, 0, 0]} rotation={[0, Math.PI/2, 0]}>
        <ringGeometry args={[0.09, 0.11, 24]} />
        <meshBasicMaterial color="#d35400" transparent opacity={0.0} />
      </mesh>
      {/* Mounting pads */}
      {[[-0.19, 0.16],[-0.19,-0.16],[0.19,0.16],[0.19,-0.16]].map(([y,z],i) => (
        <mesh key={i} position={[0, y, z]}>
          <cylinderGeometry args={[0.016, 0.016, 0.06, 8]} rotation={[0,0,Math.PI/2]} />
          <meshStandardMaterial color="#c9960a" metalness={0.8} roughness={0.25} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Telemetry Antenna ────────────────────────────────────────────────────────
function TelemetryAntennaModel() {
  const ref = useSpinFloat(0.36);
  const tipRef = useRef();
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.rotation.z = Math.sin(state.clock.getElapsedTime() * 3) * 0.04;
    if (tipRef.current) {
      const p = 0.4 + 0.6 * Math.sin(state.clock.getElapsedTime() * 6);
      tipRef.current.material.emissiveIntensity = p * 2.5;
      tipRef.current.material.color.setRGB(0.05, 0.35 * p, 0.95);
      tipRef.current.material.emissive.setRGB(0.02, 0.2 * p, 0.8);
    }
  });
  return (
    <group ref={ref} scale={[3.2, 3.2, 3.2]} position={[0, -0.35, 0]}>
      {/* Base bracket */}
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[0.10, 0.05, 0.08]} />
        <meshStandardMaterial color="#2a2d32" roughness={0.75} />
      </mesh>
      {/* Rod */}
      <mesh castShadow material={useMemo(() => mat.brushedAl(), [])}>
        <cylinderGeometry args={[0.013, 0.015, 0.64, 10]} />
      </mesh>
      {/* LED tip */}
      <mesh ref={tipRef} position={[0, 0.34, 0]}>
        <sphereGeometry args={[0.044, 14, 14]} />
        <meshStandardMaterial color="#2563eb" emissive="#1d4ed8" emissiveIntensity={2.0} roughness={0.06} metalness={0.1} />
      </mesh>
      {/* Point light from tip */}
      <pointLight position={[0, 0.34, 0]} color="#3b82f6" intensity={0.8} distance={2.0} decay={2} />
    </group>
  );
}

// ─── LED Headlights ───────────────────────────────────────────────────────────
function LedHeadlightsModel() {
  const ref = useSpinFloat(0.35);
  const lensMat = useMemo(() => mat.headlightLens(), []);
  return (
    <group ref={ref} scale={[4.0, 4.0, 4.0]}>
      {/* Housing (brushed aluminium cup) */}
      <mesh castShadow>
        <sphereGeometry args={[0.1, 14, 14, 0, Math.PI]} />
        <meshStandardMaterial color="#6b7280" metalness={0.72} roughness={0.28} side={THREE.BackSide} />
      </mesh>
      {/* Lens front */}
      <mesh position={[0, 0, 0]} rotation={[0, Math.PI/2, 0]} material={lensMat}>
        <circleGeometry args={[0.09, 14]} />
      </mesh>
      {/* LED emitter ring */}
      <mesh position={[-0.02, 0, 0]}>
        <torusGeometry args={[0.04, 0.016, 8, 16]} />
        <meshStandardMaterial color="#fffbe8" emissive="#fff8d0" emissiveIntensity={3.0} />
      </mesh>
      {/* Point light */}
      <pointLight position={[0.1, 0, 0]} color="#fffbe8" intensity={1.5} distance={3.0} decay={2} />
      {/* Rim ring */}
      <mesh rotation={[0, Math.PI/2, 0]}>
        <torusGeometry args={[0.095, 0.014, 8, 16]} />
        <meshStandardMaterial color="#9ca3af" metalness={0.7} roughness={0.3} />
      </mesh>
    </group>
  );
}

// ─── Studio lighting setup ────────────────────────────────────────────────────
function StudioLights() {
  return (
    <>
      {/* Key light — warm golden from upper-right */}
      <directionalLight
        castShadow
        intensity={2.2}
        position={[4, 6, 3]}
        color="#fde68a"
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={3}
        shadow-camera-bottom={-3}
        shadow-bias={-0.0005}
      />
      {/* Fill light — cool blue from left */}
      <directionalLight intensity={0.55} position={[-5, 3, 2]} color="#bfdbfe" />
      {/* Rim light — warm from behind */}
      <directionalLight intensity={0.7} position={[0, 2, -5]} color="#fcd34d" />
      {/* Soft ambient */}
      <ambientLight intensity={0.2} color="#fffbeb" />
      {/* Floor bounce */}
      <hemisphereLight args={["#fde68a", "#3d2010", 0.35]} />
    </>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function BodyPartsShowcase() {
  const partsList = [
    { id: 'arduino',      name: 'Arduino Uno',               qty: 1,      desc: 'Brain of the bot. Runs the embedded control loops, processes sensor inputs, and drives motor and servo outputs via PWM.', component: <ArduinoUnoModel /> },
    { id: 'bluetooth',    name: 'HC-05 Bluetooth Module',    qty: 1,      desc: 'Enables wireless SPP (Serial Port Profile) connection to receive steering vectors, speed adjustments, and telemetry queries over Bluetooth.', component: <BluetoothModel /> },
    { id: 'driver',       name: 'L298N Motor Driver',        qty: 1,      desc: 'Dual H-bridge controller capable of driving two high-current DC gear motors from the Arduino PWM signals with full direction control.', component: <MotorDriverModel /> },
    { id: 'motors',       name: 'DC Gear Motors (BO Motors)', qty: 2,     desc: 'Provides differential-drive mechanical propulsion. Yellow gearbox housing with a brushed DC motor running at ~200 RPM for navigation.', component: <BoMotorModel /> },
    { id: 'wheels',       name: 'Wheels & Tyre',             qty: 4,      desc: 'Chunky rubber-compound tyres on orange powder-coated rims. Tread grooves provide soil grip during field navigation.', component: <WheelModel /> },
    { id: 'servo',        name: 'SG90 Micro Servo',          qty: 1,      desc: 'Seed gate keeper. Pivots the drop bracket mechanism to deposit seeds at precisely calculated spacing cycles.', component: <ServoModel /> },
    { id: 'batteries',    name: '7.4V Li-ion Pack (2× 18650)', qty: 1,   desc: 'High-capacity lithium-ion cells in a series 2S pack providing dedicated 7.4V power for the DC gear motors and actuators.', component: <BatteryPackModel /> },
    { id: 'power',        name: '9V Battery / Power Bank',   qty: 1,      desc: 'Independent clean power supply for the Arduino MCU logic to prevent electrical motor noise causing brown-outs or resets.', component: <NineVoltBatteryModel /> },
    { id: 'chassis',      name: 'Laser-Cut Acrylic Chassis', qty: '1 set', desc: 'Transparent acrylic base plates with precision-cut mounting slots and standoff holes for rigid component assembly.', component: <ChassisModel /> },
    { id: 'hardware',     name: 'M3 Bolts, Standoffs & Nuts', qty: '~20', desc: 'Stainless M3 hex-head machine screws, threaded standoffs, and lock nuts keeping all modules structurally rigid.', component: <HardwareModel /> },
    { id: 'wedge_chassis', name: 'Wedge Chassis Casing',     qty: 1,      desc: 'Sleek matte graphite ABS plastic aerodynamic outer shell that encloses and protects all internal electronics from soil and debris.', component: <WedgeChassisModel /> },
    { id: 'hopper',       name: 'Seed Hopper',               qty: 1,      desc: 'Injection-moulded ABS funnel tank with orange top trim and a translucent side window to visually monitor seed level.', component: <SeedHopperModel /> },
    { id: 'oled',         name: 'OLED Status Display',       qty: 1,      desc: 'Live 128×64 OLED screen module showing real-time connection state, speed level, and sowing rate.', component: <OledDisplayModel /> },
    { id: 'antenna',      name: 'Telemetry Antenna',         qty: 1,      desc: 'Whip antenna with a pulsing RGB LED tip: blue=connected, red=failed, white=scanning. Flexes slightly during motion.', component: <TelemetryAntennaModel /> },
    { id: 'headlights',   name: 'LED Headlights',            qty: 2,      desc: 'High-intensity halogen-white LED lighting pods with aluminium reflector housing for autonomous operation in low-light conditions.', component: <LedHeadlightsModel /> },
  ];

  const [selectedId, setSelectedId] = useState('arduino');
  const activePart = partsList.find(p => p.id === selectedId) || partsList[0];

  return (
    <div style={{
      width: '100%',
      height: 'calc(100% - 60px)',
      position: 'absolute',
      top: '60px',
      left: 0,
      display: 'flex',
      background: 'linear-gradient(135deg, #0a0c10 0%, #0f1218 60%, #111520 100%)',
      color: '#eae5db',
      fontFamily: 'Inter, sans-serif'
    }}>
      {/* ── Left sidebar: Bill of Materials ─────────────────────────────────── */}
      <div style={{
        width: '320px',
        minWidth: '280px',
        height: '100%',
        borderRight: '1px solid rgba(211, 84, 0, 0.15)',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(10, 12, 16, 0.6)',
        backdropFilter: 'blur(12px)',
      }}>
        <div style={{ padding: '20px 20px 12px', borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
          <div style={{ fontSize: '0.65rem', letterSpacing: '0.12em', color: '#d35400', fontWeight: '700', textTransform: 'uppercase', marginBottom: '4px' }}>SeedBot v1.0</div>
          <h2 style={{ fontSize: '1.1rem', margin: 0, color: '#eae5db', fontWeight: '800' }}>Bill of Materials</h2>
          <div style={{ fontSize: '0.72rem', color: '#7a7060', marginTop: '4px' }}>{partsList.length} components</div>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '12px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
          {partsList.map((part) => {
            const active = part.id === selectedId;
            return (
              <button
                key={part.id}
                onClick={() => setSelectedId(part.id)}
                style={{
                  width: '100%',
                  background: active
                    ? 'linear-gradient(135deg, rgba(201,79,0,0.25), rgba(201,79,0,0.12))'
                    : 'rgba(255,255,255,0.025)',
                  border: '1px solid',
                  borderColor: active ? 'rgba(211,84,0,0.5)' : 'rgba(255,255,255,0.05)',
                  borderRadius: '8px',
                  color: active ? '#fff' : '#c0bab0',
                  padding: '10px 14px',
                  cursor: 'pointer',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  transition: 'all 0.18s ease',
                  textAlign: 'left',
                  boxShadow: active ? '0 0 12px rgba(211,84,0,0.15)' : 'none',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                  <span style={{ fontWeight: '700', fontSize: '0.82rem', lineHeight: 1.3 }}>{part.name}</span>
                  <span style={{ fontSize: '0.68rem', color: active ? 'rgba(255,200,150,0.8)' : '#60544a' }}>
                    Qty: {part.qty}
                  </span>
                </div>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"
                  style={{ opacity: active ? 1 : 0.3, flexShrink: 0 }}>
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Right: 3D Canvas + Info Card ─────────────────────────────────────── */}
      <div style={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>

        {/* Canvas label */}
        <div style={{
          position: 'absolute', top: 16, left: 24, zIndex: 10,
          display: 'flex', alignItems: 'center', gap: '10px'
        }}>
          <div style={{
            background: 'rgba(10,12,16,0.75)', backdropFilter: 'blur(10px)',
            border: '1px solid rgba(211,84,0,0.3)', borderRadius: '8px',
            padding: '6px 14px', fontSize: '0.78rem', color: '#d35400', fontWeight: '700',
            letterSpacing: '0.08em'
          }}>
            3D PREVIEW
          </div>
          <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.3)' }}>
            Drag to rotate · Scroll to zoom
          </div>
        </div>

        {/* R3F Canvas */}
        <div style={{ flex: 1, width: '100%' }}>
          <Canvas
            shadows="soft"
            gl={{
              antialias: true,
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.1,
              outputColorSpace: THREE.SRGBColorSpace,
              powerPreference: 'high-performance',
            }}
            camera={{ position: [0, 1.2, 3.5], fov: 42 }}
            dpr={[1, 1.5]}
          >
            {/* Dark studio environment */}
            <color attach="background" args={['#080a0e']} />
            <fog attach="fog" args={['#080a0e', 8, 22]} />

            {/* Studio lights */}
            <StudioLights />

            {/* Contact shadow under part */}
            <ContactShadows
              position={[0, -1.2, 0]}
              opacity={0.7}
              scale={6}
              blur={2.8}
              far={2.5}
              resolution={256}
              color="#1a0a00"
            />

            {/* Dark studio floor */}
            <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -1.22, 0]} receiveShadow>
              <planeGeometry args={[20, 20]} />
              <meshStandardMaterial color="#0c0e12" roughness={0.92} metalness={0.08} />
            </mesh>

            {/* Render active 3D part */}
            {activePart.component}

            <OrbitControls
              enablePan={false}
              enableZoom={true}
              minDistance={1.5}
              maxDistance={8.0}
              enableDamping
              dampingFactor={0.08}
              autoRotate={false}
            />
          </Canvas>
        </div>

        {/* Floating info card */}
        <div style={{
          position: 'absolute',
          bottom: '20px',
          left: '20px',
          right: '20px',
          background: 'rgba(8, 10, 14, 0.88)',
          border: '1px solid rgba(211,84,0,0.2)',
          borderRadius: '12px',
          padding: '16px 20px',
          backdropFilter: 'blur(24px)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.6)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px' }}>
            <span style={{ fontSize: '1.05rem', fontWeight: '800', color: '#d35400', letterSpacing: '-0.01em' }}>
              {activePart.name}
            </span>
            <span style={{
              fontSize: '0.68rem',
              background: 'rgba(211,84,0,0.15)',
              border: '1px solid rgba(211,84,0,0.25)',
              padding: '3px 10px',
              borderRadius: '5px',
              color: '#eae5db',
              whiteSpace: 'nowrap',
              flexShrink: 0,
            }}>
              × {activePart.qty}
            </span>
          </div>
          <p style={{ fontSize: '0.79rem', color: '#9a9488', lineHeight: '1.5', margin: 0 }}>
            {activePart.desc}
          </p>
        </div>
      </div>
    </div>
  );
}
