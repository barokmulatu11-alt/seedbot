/**
 * @file RobotModel.jsx — Photorealistic PBR robot materials
 * All existing geometry and logic preserved. Materials upgraded to MeshPhysicalMaterial
 * with clearcoat, roughness variation, and realistic surface properties.
 * Headlights emit actual light. Antenna flexes during motion.
 */

import React, { useRef, useMemo, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { useRobotState } from '../simulation/useRobotState.jsx';

// ─── Wheel dust particle trails ───────────────────────────────────────────────
function WheelDust({ x, z }) {
  const { currentLinearVelocity } = useRobotState();
  const particleMeshRef = useRef();
  
  // Precompute static offset phases for particles
  const particles = useMemo(() => {
    return Array.from({ length: 6 }, () => ({
      xOff: (Math.random() - 0.5) * 0.1,
      zOff: (Math.random() - 0.5) * 0.08,
      speedY: 0.35 + Math.random() * 0.45,
      speedX: -0.85 - Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
    }));
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame((state) => {
    if (!particleMeshRef.current) return;
    const t = state.clock.getElapsedTime();
    const vel = currentLinearVelocity?.current ?? 0;
    const isMoving = Math.abs(vel) > 0.05;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (!isMoving) {
        dummy.position.set(0, -99, 0);
        dummy.scale.set(0, 0, 0);
      } else {
        const life = (t + p.phase) % 0.8;
        const progress = life / 0.8;
        const dir = vel >= 0 ? 1 : -1;
        const py = -0.3 + p.speedY * progress;
        const px = -0.32 * dir + p.speedX * progress * life * dir;
        const pz = p.zOff;
        
        dummy.position.set(px, py, pz);
        const scale = (1 - progress) * 0.038;
        dummy.scale.setScalar(scale);
      }
      dummy.updateMatrix();
      particleMeshRef.current.setMatrixAt(i, dummy.matrix);
    }
    particleMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={particleMeshRef} args={[null, null, particles.length]}>
      <sphereGeometry args={[1, 5, 4]} />
      <meshBasicMaterial color="#a08460" transparent opacity={0.25} depthWrite={false} />
    </instancedMesh>
  );
}

export default function RobotModel({ speedStep, rateStep, connectionState, isShowcase = false, showcaseDeploy = false, explodeProgress = 0, onPartSelect = () => {} }) {
  const {
    botPosition,
    botRotation,
    leftWheelAngle,
    rightWheelAngle,
    servoAngle,
    currentLinearVelocity,
    isNight,
    isSowing,
    deployProgress,
    selectedCrop,
    seedsRemaining
  } = useRobotState();

  const [hoveredPart, setHoveredPart] = React.useState(null);

  const groupRef       = useRef();
  const servoHornRef   = useRef();
  const antennaTipRef  = useRef();
  const antennaRodRef  = useRef();
  const headlightL     = useRef();
  const headlightR     = useRef();
  const wheel0 = useRef(); const wheel1 = useRef();
  const wheel2 = useRef(); const wheel3 = useRef();
  const wheelRefs = [wheel0, wheel1, wheel2, wheel3];
  
  const frontOpenerRef = useRef();
  const rearCloserRef  = useRef();
  const trenchRef      = useRef();

  const hopperSeedsRef = useRef();

  const { wheatGeo, wheatMat } = useMemo(() => {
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

    // WHEAT GEO: small elongated oval shape with slightly pointed ends and a longitudinal crease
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

    return { wheatGeo: wGeo, wheatMat: wMat };
  }, []);

  const hopperSeeds = useMemo(() => {
    const list = [];
    const count = 350;
    
    // Distribute seeds inside a truncated cone matching the hopper's physical volume
    for (let i = 0; i < count; i++) {
      const tY = Math.random(); // 0 to 1
      const y = 0.58 + 0.44 * tY;
      const rMax = THREE.MathUtils.lerp(0.13, 0.22, tY);
      const r = Math.pow(Math.random(), 0.7) * rMax;
      const theta = Math.random() * Math.PI * 2;
      
      const px = -0.24 + r * Math.cos(theta);
      const pz = r * Math.sin(theta);
      
      const rotX = Math.random() * Math.PI * 2;
      const rotY = Math.random() * Math.PI * 2;
      const rotZ = Math.random() * Math.PI * 2;
      const s = 0.85 + Math.random() * 0.3;
      const randColor = Math.random();
      
      list.push({
        x: px,
        y: y,
        z: pz,
        rotX,
        rotY,
        rotZ,
        scale: s,
        randColor,
        tY
      });
    }
    list.sort((a, b) => a.y - b.y);
    return list;
  }, []);

  // ── OLED canvas ────────────────────────────────────────────────────────────
  const screenCanvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 128;
    return c;
  }, []);

  const screenTexture = useMemo(() => {
    const tex = new THREE.CanvasTexture(screenCanvas);
    tex.minFilter = THREE.LinearFilter;
    return tex;
  }, [screenCanvas]);

  useEffect(() => {
    const ctx = screenCanvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#d35400';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.font = 'bold 16px Courier New, monospace';
    ctx.fillStyle = '#aba092';
    ctx.fillText('LINK:', 20, 36);
    const isConnected = connectionState === 'CONNECTED';
    if (isConnected) {
      ctx.beginPath(); ctx.arc(80, 30, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#10b981'; ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.fillText('ACTIVE', 96, 36);
    } else {
      ctx.beginPath(); ctx.arc(80, 30, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#4b5563'; ctx.fill();
      ctx.fillStyle = '#6b7280';
      ctx.fillText('OFFLINE', 96, 36);
    }
    ctx.fillStyle = '#eae5db';
    ctx.fillText('SPEED:', 20, 68);
    const speedVal = isConnected ? speedStep : 0;
    ctx.fillStyle = '#d35400';
    for (let i = 0; i < 9; i++) {
      if (i < speedVal) ctx.fillRect(90 + i * 14, 55, 10, 16);
      else { ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.strokeRect(90 + i * 14, 55, 10, 16); }
    }
    ctx.fillStyle = '#eae5db';
    ctx.fillText('RATE:', 20, 100);
    const rateVal = isConnected ? rateStep : 0;
    ctx.fillStyle = '#10b981';
    for (let i = 0; i < 10; i++) {
      if (i < rateVal) ctx.fillRect(90 + i * 13, 87, 9, 16);
      else { ctx.strokeStyle = 'rgba(255,255,255,0.15)'; ctx.lineWidth = 1; ctx.strokeRect(90 + i * 13, 87, 9, 16); }
    }
    screenTexture.needsUpdate = true;
  }, [connectionState, speedStep, rateStep, screenCanvas, screenTexture]);

  // ── Procedural tire maps for agricultural chevron tread & mud ────────────────
  const tireMaps = useMemo(() => {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    const ctx = canvas.getContext('2d');
    
    // Base dark rubber color
    ctx.fillStyle = '#1c1916';
    ctx.fillRect(0, 0, size, size);
    
    // Draw agricultural chevron tractor tread blocks (muddy colored blocks)
    ctx.fillStyle = '#2d241d';
    for (let y = 0; y < size; y += 32) {
      // Left tread block (chevron)
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(100, y + 12);
      ctx.lineTo(100, y + 24);
      ctx.lineTo(0, y + 12);
      ctx.fill();
      
      // Right tread block (offset chevron)
      ctx.beginPath();
      ctx.moveTo(256, y + 16);
      ctx.lineTo(156, y + 28);
      ctx.lineTo(156, y + 40);
      ctx.lineTo(256, y + 28);
      ctx.fill();
    }
    
    // Dry mud splatters on top
    ctx.fillStyle = '#7a5e43';
    ctx.globalAlpha = 0.45;
    for (let i = 0; i < 40; i++) {
      const rx = Math.random() * size;
      const ry = Math.random() * size;
      const r = 2 + Math.random() * 8;
      ctx.beginPath();
      ctx.arc(rx, ry, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1.0;
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 6);
    
    // Generate matching bump map for physical depth/elevation
    const bumpCanvas = document.createElement('canvas');
    bumpCanvas.width = size; bumpCanvas.height = size;
    const bctx = bumpCanvas.getContext('2d');
    bctx.fillStyle = '#000000';
    bctx.fillRect(0, 0, size, size);
    bctx.fillStyle = '#ffffff';
    for (let y = 0; y < size; y += 32) {
      bctx.beginPath();
      bctx.moveTo(0, y);
      bctx.lineTo(100, y + 12);
      bctx.lineTo(100, y + 24);
      bctx.lineTo(0, y + 12);
      bctx.fill();
      
      bctx.beginPath();
      bctx.moveTo(256, y + 16);
      bctx.lineTo(156, y + 28);
      bctx.lineTo(156, y + 40);
      bctx.lineTo(256, y + 28);
      bctx.fill();
    }
    
    const bumpTexture = new THREE.CanvasTexture(bumpCanvas);
    bumpTexture.wrapS = THREE.RepeatWrapping;
    bumpTexture.wrapT = THREE.RepeatWrapping;
    bumpTexture.repeat.set(1, 6);
    
    return { map: texture, bumpMap: bumpTexture };
  }, []);

  // ── PBR material library ───────────────────────────────────────────────────
  const M = useMemo(() => ({

    // Inner electronics
    pcbBlue: new THREE.MeshStandardMaterial({ color: '#0055ff', roughness: 0.6, metalness: 0.4 }),
    pcbGreen: new THREE.MeshStandardMaterial({ color: '#007700', roughness: 0.7, metalness: 0.2 }),
    pcbRed: new THREE.MeshStandardMaterial({ color: '#aa0000', roughness: 0.5, metalness: 0.3 }),
    batteryWrap: new THREE.MeshStandardMaterial({ color: '#2266aa', roughness: 0.4, metalness: 0.1 }),
    wireRed: new THREE.MeshStandardMaterial({ color: '#ff1111', roughness: 0.4 }),
    wireBlack: new THREE.MeshStandardMaterial({ color: '#111111', roughness: 0.4 }),
    wireYellow: new THREE.MeshStandardMaterial({ color: '#ffcc00', roughness: 0.4 }),
    motorYellow: new THREE.MeshStandardMaterial({ color: '#ffdd00', roughness: 0.6 }),

    // Matte ABS plastic chassis — graphite grey, fingerprint-worn
    chassis: new THREE.MeshPhysicalMaterial({
      color: '#4e5560',
      roughness: 0.72,
      metalness: 0.18,
      clearcoat: 0.12,
      clearcoatRoughness: 0.6,
      reflectivity: 0.3,
    }),
    // Seed hopper — slightly darker ABS
    hopper: new THREE.MeshPhysicalMaterial({
      color: '#3e4550',
      roughness: 0.65,
      metalness: 0.2,
      clearcoat: 0.08,
      clearcoatRoughness: 0.7,
    }),
    // Orange accent trim — semi-gloss powder-coat
    accent: new THREE.MeshPhysicalMaterial({
      color: '#c94f00',
      roughness: 0.38,
      metalness: 0.05,
      clearcoat: 0.4,
      clearcoatRoughness: 0.3,
      reflectivity: 0.5,
    }),
    // Brushed aluminium — shafts, brackets, screws
    metal: new THREE.MeshStandardMaterial({
      color: '#8a8078',
      roughness: 0.22,
      metalness: 0.88,
    }),
    // High-durability brushed steel for agricultural implements
    brushedSteel: new THREE.MeshPhysicalMaterial({
      color: '#8b939e',
      roughness: 0.55,
      metalness: 0.85,
      clearcoat: 0.1,
      clearcoatRoughness: 0.4,
    }),
    // Screen bezel — matte black ABS
    darkPlastic: new THREE.MeshStandardMaterial({
      color: '#0d1014',
      roughness: 0.82,
      metalness: 0.08,
    }),
    // Rubber tyres — tractor chevron tread with mud splatters
    tire: new THREE.MeshStandardMaterial({
      map: tireMaps.map,
      bumpMap: tireMaps.bumpMap,
      bumpScale: 0.045,
      roughness: 0.95,
      metalness: 0.0,
    }),
    // Hub cap spokes — bright white plastic
    spoke: new THREE.MeshStandardMaterial({
      color: '#f0ece5',
      roughness: 0.55,
      metalness: 0.05,
    }),
    // Dark gray hubcap
    darkMetalHub: new THREE.MeshStandardMaterial({
      color: '#334155',
      roughness: 0.35,
      metalness: 0.82,
    }),
    // Antenna tip LED (dynamic each frame)
    antennaTip: new THREE.MeshStandardMaterial({
      color: '#52525b',
      emissive: '#000000',
      roughness: 0.06,
      metalness: 0.1,
    }),
    // Headlight housing — brushed aluminium cup
    headlightHousing: new THREE.MeshStandardMaterial({
      color: '#70706a',
      roughness: 0.28,
      metalness: 0.82,
    }),
    // Headlight lens — bright emissive glass
    headlight: new THREE.MeshPhysicalMaterial({
      color: '#fffdf0',
      roughness: 0.02,
      metalness: 0.0,
      transmission: 0.5,
      transparent: true,
      emissive: '#fff8d0',
      emissiveIntensity: 2.2,
    }),
    
    // Seed Piles inside Hopper
    maizePile: new THREE.MeshStandardMaterial({
      color: '#e8aa1c',
      roughness: 0.4,
    }),
    barleyPile: new THREE.MeshStandardMaterial({
      color: '#d4c29c',
      roughness: 0.9,
    }),
  }), []);

  // ── Per-frame update ───────────────────────────────────────────────────────
  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const t = state.clock.getElapsedTime();
    const speed = currentLinearVelocity?.current ?? 0;

    // Hopper Wheat seeds updates
    if (selectedCrop === 'WHEAT' && hopperSeedsRef.current) {
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      const fillRatio = seedsRemaining / 10000;
      
      for (let i = 0; i < hopperSeeds.length; i++) {
        const seed = hopperSeeds[i];
        if (seed.tY > fillRatio) {
          dummy.position.set(0, -99, 0);
          dummy.scale.set(0, 0, 0);
        } else {
          dummy.position.set(seed.x, seed.y, seed.z);
          dummy.rotation.set(seed.rotX, seed.rotY, seed.rotZ);
          dummy.scale.set(seed.scale, seed.scale, seed.scale);
        }
        dummy.updateMatrix();
        hopperSeedsRef.current.setMatrixAt(i, dummy.matrix);
        
        color.setHSL(0.09 + seed.randColor * 0.03, 0.45 + seed.randColor * 0.15, 0.42 + seed.randColor * 0.12);
        hopperSeedsRef.current.setColorAt(i, color);
      }
      hopperSeedsRef.current.instanceMatrix.needsUpdate = true;
      if (hopperSeedsRef.current.instanceColor) {
        hopperSeedsRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Mechanism deployment animation logic
    const targetDeploy = isShowcase ? showcaseDeploy : (isSowing && connectionState === 'CONNECTED');
    const dt = Math.min(delta, 0.05);
    const deploySpeed = dt / 1.0; // 1.0s transition
    if (targetDeploy) deployProgress.current = Math.min(1.0, deployProgress.current + deploySpeed);
    else deployProgress.current = Math.max(0.0, deployProgress.current - deploySpeed);
    
    // Smooth ease-in-out curve for mechanisms
    const ease = deployProgress.current * deployProgress.current * (3 - 2 * deployProgress.current);

    if (frontOpenerRef.current) {
      // Retracted: horizontal tucked under (Math.PI / 2)
      // Deployed: rotated down around -Math.PI / 8
      const retractedAngle = Math.PI / 2;
      const deployedAngle = -Math.PI / 8;
      frontOpenerRef.current.rotation.z = THREE.MathUtils.lerp(retractedAngle, deployedAngle, ease);
    }
    
    if (rearCloserRef.current) {
      // Retracted: rotated up towards chassis
      const retractedAngleR = -Math.PI / 2 + 0.3;
      const deployedAngleR = Math.PI / 6;
      rearCloserRef.current.rotation.z = THREE.MathUtils.lerp(retractedAngleR, deployedAngleR, ease);
    }

    if (trenchRef.current) {
      // Show dug trench proportional to deployment
      const trenchScale = Math.max(0.001, deployProgress.current);
      trenchRef.current.scale.set(1, trenchScale, trenchScale);
    }

    if (isShowcase) {
      // Showcase mode: fixed center, static geometry
      groupRef.current.position.set(0, 0, 0);
      groupRef.current.rotation.set(0, 0, 0);
      if (servoHornRef.current) servoHornRef.current.rotation.y = 0;
      if (antennaRodRef.current) antennaRodRef.current.rotation.x = 0;
      if (antennaTipRef.current) {
        antennaTipRef.current.material.color.setRGB(0.05, 0.35, 0.95);
        antennaTipRef.current.material.emissive.setRGB(0.02, 0.2, 0.8);
        antennaTipRef.current.material.emissiveIntensity = 2;
      }
      M.headlight.emissiveIntensity = 2.5;
      screenTexture.needsUpdate = true;
      return;
    }

    // 1. Position + rotation
    groupRef.current.position.set(
      botPosition.current.x,
      botPosition.current.y,
      botPosition.current.z
    );
    groupRef.current.rotation.y = botRotation.current;

    // 2. Suspension micro-vibration while moving
    if (Math.abs(speed) > 0.05) {
      const vib = Math.sin(t * 28) * 0.003 * Math.min(Math.abs(speed) * 2, 1);
      groupRef.current.position.y += vib;
      groupRef.current.rotation.z = Math.sin(t * 22) * 0.004;
    } else {
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, 0, delta * 8);
    }

    // 3. Wheel spin
    if (wheelRefs[0].current) {
      wheelRefs[0].current.rotation.z = leftWheelAngle.current;
      wheelRefs[2].current.rotation.z = leftWheelAngle.current;
      wheelRefs[1].current.rotation.z = rightWheelAngle.current;
      wheelRefs[3].current.rotation.z = rightWheelAngle.current;
    }

    // 4. Servo horn
    if (servoHornRef.current) {
      servoHornRef.current.rotation.y = (servoAngle.current * Math.PI) / 180;
    }

    // 5. Antenna flex (sways opposite to acceleration)
    if (antennaRodRef.current) {
      const sway = Math.sin(t * 8 + 1.2) * 0.04 * Math.min(Math.abs(speed) * 3, 1);
      antennaRodRef.current.rotation.x = THREE.MathUtils.lerp(antennaRodRef.current.rotation.x, sway, delta * 12);
    }

    // 6. Antenna tip LED — pulsing colour by connection state
    if (antennaTipRef.current) {
      if (connectionState === 'CONNECTED') {
        const p = 0.35 + 0.65 * Math.sin(t * 6);
        antennaTipRef.current.material.color.setRGB(0.05, 0.35 * p, 0.95);
        antennaTipRef.current.material.emissive.setRGB(0.02, 0.2 * p, 0.8);
        antennaTipRef.current.material.emissiveIntensity = p * 2;
      } else if (connectionState === 'SCANNING' || connectionState === 'PAIRING') {
        const b = Math.floor(t * 8) % 2 === 0;
        antennaTipRef.current.material.color.setHex(b ? 0x2563eb : 0x1e3a8a);
        antennaTipRef.current.material.emissive.setHex(b ? 0x1d4ed8 : 0x000000);
        antennaTipRef.current.material.emissiveIntensity = b ? 2.5 : 0;
      } else if (connectionState === 'FAILED') {
        const b = Math.floor(t * 12) % 2 === 0;
        antennaTipRef.current.material.color.setHex(b ? 0xef4444 : 0x550000);
        antennaTipRef.current.material.emissive.setHex(b ? 0xdc2626 : 0x000000);
        antennaTipRef.current.material.emissiveIntensity = b ? 3.0 : 0;
      } else {
        const br = 0.15 + 0.1 * Math.sin(t * 2);
        antennaTipRef.current.material.color.setRGB(0.3, 0.3, 0.3);
        antennaTipRef.current.material.emissive.setRGB(br, br, br);
        antennaTipRef.current.material.emissiveIntensity = 0.4;
      }
    }

    // 7. Dynamic headlight intensity
    M.headlight.emissiveIntensity = isNight ? 2.5 : 0.05;

    // 8. OLED texture refresh
    screenTexture.needsUpdate = true;
  });

  // ── Wheel factory — lathe-profile agricultural tire ───────────────────────
  //
  // Strategy: THREE.LatheGeometry revolves a 2-D cross-section profile around
  // the Y axis → produces a single, seamless, smooth tire body with:
  //   • Rounded outer shoulder
  //   • Slightly concave sidewalls
  //   • Gradual taper toward the bead/rim seat
  // No stacking, no rings, no layers — one clean mesh.
  //
  // Tread lugs are BoxGeometry blocks placed just proud of the tire surface,
  // rotated into position around the circumference and slightly inset so they
  // appear molded rather than glued on.

  const tireMeshGeo = useMemo(() => {
    // Cross-section profile points: (radius, y) pairs
    // These trace half the tire silhouette from rim bead → sidewall → shoulder → tread face
    const points = [];
    const addPt = (r, y) => points.push(new THREE.Vector2(r, y));

    // Inner bead / rim seat  (r, y along lathe Y-axis which will become Z-axis after rotation)
    addPt(0.152, -0.140);  // rim bead
    addPt(0.155, -0.135);
    addPt(0.158, -0.115);

    // Sidewall — slight outward bulge
    addPt(0.178, -0.086);
    addPt(0.218, -0.038);
    addPt(0.255,  0.000);  // max sidewall width equator

    // Shoulder — smooth curve to tread
    addPt(0.284,  0.044);
    addPt(0.306,  0.080);
    addPt(0.317,  0.110);

    // Tread face outer region
    addPt(0.320,  0.128);
    addPt(0.320,  0.138);

    // Mirror symmetrically for the other sidewall
    const mirrored = [];
    for (let i = points.length - 1; i >= 0; i--) {
      mirrored.push(new THREE.Vector2(points[i].x, -points[i].y));
    }
    const profile = [...points, ...mirrored];

    // 48 segments for a smooth, high-polygon wheel
    return new THREE.LatheGeometry(profile, 48);
  }, []);

  const tireMat = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#111210',        // Deep matte black rubber
    roughness: 0.96,
    metalness: 0.00,
    clearcoat: 0.0,
    // Slight rubber micro-surface variation via roughnessMap built below
  }), []);

  // Sidewall roughness texture — fine rubber grain
  const tireRoughTex = useMemo(() => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#888';
    ctx.fillRect(0, 0, size, size);
    // Fine grain noise
    for (let i = 0; i < 3000; i++) {
      const gx = Math.random() * size;
      const gy = Math.random() * size;
      const gs = 0.5 + Math.random() * 1.5;
      const gv = 120 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgb(${gv},${gv},${gv})`;
      ctx.fillRect(gx, gy, gs, gs);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    return tex;
  }, []);

  // Small soil / dust color variation texture
  const tireDustTex = useMemo(() => {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0e0d0c';
    ctx.fillRect(0, 0, size, size);
    // Dry soil blobs in grooves
    for (let i = 0; i < 60; i++) {
      const gx = Math.random() * size;
      const gy = Math.random() * size;
      const r  = 1 + Math.random() * 4;
      const alpha = 0.15 + Math.random() * 0.25;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(120,90,55,${alpha.toFixed(2)})`;
      ctx.fill();
    }
    // Fine scratches across surface
    ctx.strokeStyle = 'rgba(60,50,40,0.3)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i < 20; i++) {
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 30, sy + (Math.random() - 0.5) * 5);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 3);
    return tex;
  }, []);

  // Apply textures to tire material after both are ready
  useMemo(() => {
    tireMat.roughnessMap = tireRoughTex;
    tireMat.map = tireDustTex;
    tireMat.needsUpdate = true;
  }, [tireMat, tireRoughTex, tireDustTex]);

  // Rim / hub material — dark gray anodized metal
  const rimMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#1e2530',
    roughness: 0.30,
    metalness: 0.88,
  }), []);

  // Bolt head material — steel
  const boltMat = useMemo(() => new THREE.MeshStandardMaterial({
    color: '#6a6a60',
    roughness: 0.20,
    metalness: 0.95,
  }), []);

  const renderWheel = (spinRef, x, z) => {
    const NUM_BOLTS = 5;
    const bolts = Array.from({ length: NUM_BOLTS }, (_, i) => i);

    // Outer face direction for bolt placement: +z or -z
    const boltFaceZ = z > 0 ? 0.148 : -0.148;

    return (
      // Static parent: slight Y scale to simulate weight compression on ground
      <group position={[x, 0.315, z]} scale={[1, 0.960, 1]}>

        {/* Rotating inner group — tire body + tread + rim all spin together */}
        <group ref={spinRef}>

          {/* ── Tire body — single lathe mesh, smooth profile ── */}
          {/* Rotate 90° on X so the lathe's Y-revolution-axis becomes Z (the spin axis) */}
          <mesh
            castShadow
            receiveShadow
            geometry={tireMeshGeo}
            material={tireMat}
            rotation={[Math.PI / 2, 0, 0]}
          />

          {/* ── Tread lugs — 12 chunky V-shaped blocks, shallow angle, wide profile ── */}
          {/* In the lug's local space (after group rotation [0,0,theta]):
              Local X = circumferential direction (along tread)   ← make this WIDE
              Local Y = radial direction (height above tire)      ← keep modest
              Local Z = axle direction (tire width)               ← wing length
              Wing rotation around local X tilts Z so the wing angles = V shape */}
          {Array.from({ length: 12 }, (_, i) => {
            const theta = (i / 12) * Math.PI * 2;
            const lugR  = 0.324;
            const px = lugR * Math.cos(theta);
            const py = lugR * Math.sin(theta);
            const LUG_W = 0.055;  // wide along circumference — chunky, not fin-like
            const LUG_H = 0.028;  // modest radial protrusion above tread surface
            const WING_L = 0.108; // wing length along axle (tire half-width)
            const V_ANGLE = Math.PI / 9; // 20° shallow V — looks molded, not splayed

            return (
              <group key={i} position={[px, py, 0]} rotation={[0, 0, theta]}>
                {/* Left wing — angles slightly toward center */}
                <mesh castShadow material={tireMat}
                  position={[0, 0, -(WING_L / 2 + 0.008)]}
                  rotation={[V_ANGLE, 0, 0]}
                >
                  <boxGeometry args={[LUG_W, LUG_H, WING_L]} />
                </mesh>
                {/* Right wing — mirrors left */}
                <mesh castShadow material={tireMat}
                  position={[0, 0,  (WING_L / 2 + 0.008)]}
                  rotation={[-V_ANGLE, 0, 0]}
                >
                  <boxGeometry args={[LUG_W, LUG_H, WING_L]} />
                </mesh>
              </group>
            );
          })}

          {/* ── Rim — after tire X-rotation, axle is Z, so rim cylinders rotate on X ── */}
          {/* Outer barrel (tire bead seat, same Z-axis as tire) */}
          <mesh castShadow rotation={[Math.PI / 2, 0, 0]} material={rimMat}>
            <cylinderGeometry args={[0.152, 0.152, 0.27, 32]} />
          </mesh>
          {/* Dish face — slightly recessed inset hub */}
          <mesh castShadow
            position={[0, 0, boltFaceZ * 0.6]}
            rotation={[Math.PI / 2, 0, 0]}
            material={rimMat}
          >
            <cylinderGeometry args={[0.105, 0.105, 0.03, 24]} />
          </mesh>
          {/* Center hub boss */}
          <mesh
            position={[0, 0, boltFaceZ]}
            rotation={[Math.PI / 2, 0, 0]}
            material={rimMat}
          >
            <cylinderGeometry args={[0.036, 0.036, 0.014, 16]} />
          </mesh>

          {/* ── 5 Hex bolt studs around hub ── */}
          {bolts.map((bIdx) => {
            const bAngle = (bIdx * Math.PI * 2) / NUM_BOLTS;
            const bx = 0.105 * Math.cos(bAngle);
            const by = 0.105 * Math.sin(bAngle);
            return (
              <mesh key={bIdx}
                position={[bx, by, boltFaceZ]}
                rotation={[Math.PI / 2, 0, bAngle]}
                material={boltMat}
              >
                <cylinderGeometry args={[0.011, 0.011, 0.020, 6]} />
              </mesh>
            );
          })}

        </group>{/* end rotating group */}

        {/* Dust particles kicked up behind rear axle only */}
        {x < 0 && <WheelDust x={x} z={z} />}

      </group>
    );
  };

  
  // ── Helper for Guide Lines ────────────────────────────────────────────────
  const renderGuide = (pos) => {
    if (pos[0]===0 && pos[1]===0 && pos[2]===0) return null;
    const pts = [new THREE.Vector3(0,0,0), new THREE.Vector3(...pos)];
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    return (
      <line geometry={geo}>
        <lineBasicMaterial attach="material" color="#94a3b8" transparent opacity={0.3} />
      </line>
    );
  };

  // ── Interactive Component Wrapper ─────────────────────────────────────────
  const interactiveWrapper = (id, pos, labelPos, children) => {
    const formatLabel = (str) => {
      if (str === 'hc05') return 'HC-05 Bluetooth';
      if (str === 'l298n') return 'L298N Motor Driver';
      if (str === 'oled_display') return 'OLED Display';
      return str.split('_').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    };

    const isHovered = hoveredPart === id;
    const isVisible = isShowcase && (explodeProgress > 0.1 || isHovered);
    const opacity = isHovered ? 1 : Math.min(1, (explodeProgress - 0.1) * 2);

    return (
      <group>
        {renderGuide(pos)}
        <group 
          position={pos} 
          onClick={(e) => { 
            e.stopPropagation(); 
            if (isShowcase && onPartSelect) onPartSelect(id); 
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            if (isShowcase) {
              document.body.style.cursor = 'pointer';
              setHoveredPart(id);
            }
          }}
          onPointerOut={(e) => {
            if (isShowcase) {
              document.body.style.cursor = 'auto';
              if (hoveredPart === id) setHoveredPart(null);
            }
          }}
        >
          {children}
          {isVisible && (
            <Html center distanceFactor={3.5} position={labelPos}>
              <div style={{
                background: 'rgba(15, 23, 42, 0.85)',
                backdropFilter: 'blur(8px)',
                padding: '4px 8px',
                borderRadius: '6px',
                color: '#f8fafc',
                fontSize: '11px',
                fontFamily: 'Inter, system-ui, sans-serif',
                fontWeight: '600',
                pointerEvents: 'none',
                border: '1px solid rgba(255,255,255,0.15)',
                whiteSpace: 'nowrap',
                opacity: opacity,
                transform: `scale(${isHovered ? 1 : Math.min(1, 0.8 + (explodeProgress - 0.1))})`,
                transition: 'opacity 0.1s ease, transform 0.1s ease',
                zIndex: isHovered ? 10 : 1
              }}>
                {formatLabel(id)}
              </div>
            </Html>
          )}
        </group>
      </group>
    );
  };

  // ── Explosion Vectors ─────────────────────────────────────────────────────
  const exUpperShell = [0, explodeProgress * 0.8, 0];
  const exLowerChassis = [0, -explodeProgress * 0.1, 0];
  const exArduino = [0, explodeProgress * 0.6, 0];
  const exHC05 = [0, explodeProgress * 0.7, 0];
  const exL298N = [explodeProgress * 0.4, explodeProgress * 0.5, 0];
  const exBattery = [-explodeProgress * 0.4, explodeProgress * 0.5, 0];
  const exServo = [0, explodeProgress * 0.4, explodeProgress * 0.4];
  const exMotorL = [0, 0, explodeProgress * 0.4];
  const exMotorR = [0, 0, -explodeProgress * 0.4];
  const exWheelL = [0, 0, explodeProgress * 0.8];
  const exWheelR = [0, 0, -explodeProgress * 0.8];
  const exHopper = [0, explodeProgress * 1.0, 0];
  const exOLED = [-explodeProgress * 0.8, explodeProgress * 0.8, 0];
  const exAntenna = [explodeProgress * 0.5, explodeProgress * 0.8, -explodeProgress * 0.5];
  const exFrontMech = [explodeProgress * 0.8, -explodeProgress * 0.3, 0];
  const exRearMech = [-explodeProgress * 0.8, -explodeProgress * 0.3, 0];
  const exBumperF = [explodeProgress * 0.7, 0, 0];

  return (
    <group ref={groupRef}>
      {/* ── Internal Electronics ──────────────────────────────────────── */}
      {interactiveWrapper('arduino_uno', exArduino, [0.1, 0.42, 0], (
        <group position={[0.1, 0.42, 0]}>
          <mesh material={M.pcbBlue}><boxGeometry args={[0.15, 0.01, 0.1]} /></mesh>
          <mesh position={[0.02, 0.01, 0]} material={M.darkPlastic}><boxGeometry args={[0.06, 0.01, 0.02]} /></mesh>
          <mesh position={[-0.07, 0.01, 0.03]} material={M.metal}><boxGeometry args={[0.02, 0.02, 0.02]} /></mesh>
        </group>
      ))}

      {interactiveWrapper('hc05', exHC05, [0.1, 0.44, -0.02], (
        <group position={[0.1, 0.44, -0.02]}>
          <mesh material={M.pcbGreen}><boxGeometry args={[0.06, 0.005, 0.04]} /></mesh>
          <mesh position={[-0.01, 0.005, 0]} material={M.darkPlastic}><boxGeometry args={[0.02, 0.005, 0.02]} /></mesh>
        </group>
      ))}

      {interactiveWrapper('l298n', exL298N, [0.3, 0.42, 0], (
        <group position={[0.3, 0.42, 0]}>
          <mesh material={M.pcbRed}><boxGeometry args={[0.08, 0.01, 0.08]} /></mesh>
          <mesh position={[0.0, 0.02, -0.02]} material={M.metal}><boxGeometry args={[0.04, 0.04, 0.01]} /></mesh>
          <mesh position={[0.0, 0.015, 0.02]} material={M.pcbBlue}><boxGeometry args={[0.06, 0.02, 0.02]} /></mesh>
        </group>
      ))}

      {interactiveWrapper('battery_pack', exBattery, [-0.1, 0.43, 0], (
        <group position={[-0.1, 0.43, 0]}>
          <mesh material={M.batteryWrap}><boxGeometry args={[0.16, 0.06, 0.08]} /></mesh>
          <mesh position={[-0.08, 0, 0]} material={M.darkPlastic}><boxGeometry args={[0.01, 0.04, 0.06]} /></mesh>
        </group>
      ))}

      {interactiveWrapper('wiring', exArduino, [0.15, 0.425, 0], (
        <group>
          <mesh position={[0.2, 0.425, 0]} material={M.wireYellow}><cylinderGeometry args={[0.002, 0.002, 0.2]} rotation={[0, 0, Math.PI/2]} /></mesh>
          <mesh position={[0.1, 0.425, 0.02]} material={M.wireRed}><cylinderGeometry args={[0.003, 0.003, 0.4]} rotation={[0, 0, Math.PI/2]} /></mesh>
          <mesh position={[0.1, 0.425, -0.02]} material={M.wireBlack}><cylinderGeometry args={[0.003, 0.003, 0.4]} rotation={[0, 0, Math.PI/2]} /></mesh>
        </group>
      ))}

      {/* ── Motors & Servo ─────────────────────────────────────────────── */}
      {interactiveWrapper('servo_sg90', exServo, [-0.24, 0.52, 0.1], (
        <group position={[-0.24, 0.52, 0.1]}>
          <mesh material={M.darkPlastic}><boxGeometry args={[0.12, 0.08, 0.1]} /></mesh>
          <group ref={servoHornRef} position={[0, 0.02, 0]}>
            <mesh material={M.spoke} position={[0.04, 0, 0]}><boxGeometry args={[0.08, 0.02, 0.14]} /></mesh>
          </group>
        </group>
      ))}

      {interactiveWrapper('motor_l', exMotorL, [0, 0.35, 0.2], (
        <group position={[0, 0.35, 0.2]}>
          <mesh material={M.motorYellow}><boxGeometry args={[0.1, 0.06, 0.06]} /></mesh>
          <mesh position={[0, 0, 0.04]} material={M.metal}><cylinderGeometry args={[0.01, 0.01, 0.08]} rotation={[Math.PI/2, 0, 0]} /></mesh>
        </group>
      ))}

      {interactiveWrapper('motor_r', exMotorR, [0, 0.35, -0.2], (
        <group position={[0, 0.35, -0.2]}>
          <mesh material={M.motorYellow}><boxGeometry args={[0.1, 0.06, 0.06]} /></mesh>
          <mesh position={[0, 0, -0.04]} material={M.metal}><cylinderGeometry args={[0.01, 0.01, 0.08]} rotation={[Math.PI/2, 0, 0]} /></mesh>
        </group>
      ))}

      {/* ── Chassis ────────────────────────────────────────────────────── */}
      {interactiveWrapper('chassis_lower', exLowerChassis, [0.02, 0.35, 0], (
        <group>
          <mesh castShadow receiveShadow position={[0.02, 0.35, 0]} material={M.chassis}>
            <boxGeometry args={[1.1, 0.10, 0.82]} />
          </mesh>
          <mesh position={[0.02, 0.30, 0]} material={M.accent}>
            <boxGeometry args={[1.0, 0.025, 0.84]} />
          </mesh>
        </group>
      ))}

      {interactiveWrapper('chassis_upper', exUpperShell, [0.02, 0.49, 0], (
        <group>
          <mesh castShadow receiveShadow position={[0.02, 0.49, 0]} material={M.chassis}>
            <boxGeometry args={[1.1, 0.18, 0.82]} />
          </mesh>
          <mesh castShadow receiveShadow position={[0.48, 0.38, 0]} rotation={[0,0,-Math.PI/12]} material={M.chassis}>
            <boxGeometry args={[0.42, 0.24, 0.82]} />
          </mesh>
          <mesh castShadow position={[-0.42, 0.58, 0]} material={M.chassis}>
            <boxGeometry args={[0.5, 0.16, 0.74]} />
          </mesh>
        </group>
      ))}

      {interactiveWrapper('front_bumper', exBumperF, [0.66, 0.36, 0], (
        <mesh castShadow position={[0.66, 0.36, 0]} rotation={[0,0,-Math.PI/12]} material={M.darkPlastic}>
          <boxGeometry args={[0.06, 0.16, 0.72]} />
        </mesh>
      ))}

      {/* ── Mechanisms ─────────────────────────────────────────────────── */}
      {interactiveWrapper('front_opener', exFrontMech, [0.50, 0.25, 0], (
        <group position={[0.50, 0.25, 0]}>
          <mesh castShadow position={[0, 0.05, 0]} material={M.chassis}><boxGeometry args={[0.12, 0.06, 0.08]} /></mesh>
          <mesh castShadow position={[0.02, 0, 0.04]} material={M.metal}><boxGeometry args={[0.06, 0.08, 0.015]} /></mesh>
          <mesh castShadow position={[0.02, 0, -0.04]} material={M.metal}><boxGeometry args={[0.06, 0.08, 0.015]} /></mesh>
          <mesh castShadow position={[0.02, -0.02, 0]} rotation={[Math.PI/2, 0, 0]} material={M.brushedSteel}><cylinderGeometry args={[0.012, 0.012, 0.12, 16]} /></mesh>
          <group ref={frontOpenerRef} position={[0.02, -0.02, 0]}>
            <mesh castShadow position={[-0.04, -0.12, 0]} rotation={[0, 0, -0.1]} material={M.brushedSteel}><boxGeometry args={[0.03, 0.24, 0.025]} /></mesh>
            <mesh castShadow position={[-0.01, -0.26, 0]} rotation={[0, 0, -0.2]} material={M.brushedSteel}><boxGeometry args={[0.07, 0.08, 0.02]} /></mesh>
            <mesh castShadow position={[-0.08, -0.06, 0.018]} rotation={[0, 0, 0.4]} material={M.metal}><cylinderGeometry args={[0.006, 0.006, 0.12, 8]} /></mesh>
          </group>
        </group>
      ))}

      {interactiveWrapper('rear_closer', exRearMech, [-0.45, 0.25, 0], (
        <group position={[-0.45, 0.25, 0]}>
          <mesh castShadow position={[0, 0.05, 0]} material={M.chassis}><boxGeometry args={[0.1, 0.08, 0.16]} /></mesh>
          <mesh castShadow position={[-0.02, -0.01, 0]} rotation={[Math.PI/2, 0, 0]} material={M.brushedSteel}><cylinderGeometry args={[0.012, 0.012, 0.36, 16]} /></mesh>
          <group ref={rearCloserRef} position={[-0.02, -0.01, 0]}>
            <mesh castShadow position={[0, -0.12, 0.15]} material={M.brushedSteel}><boxGeometry args={[0.025, 0.22, 0.015]} /></mesh>
            <mesh castShadow position={[0, -0.12, -0.15]} material={M.brushedSteel}><boxGeometry args={[0.025, 0.22, 0.015]} /></mesh>
            <mesh castShadow position={[0.04, -0.22, 0]} rotation={[0, 0, -0.25]} material={M.brushedSteel}><boxGeometry args={[0.1, 0.08, 0.38]} /></mesh>
          </group>
        </group>
      ))}

      {/* ── Wheels ─────────────────────────────────────────────────────── */}
      {interactiveWrapper('wheels_left', exWheelL, [0, 0.315, 0.58], (
        <group>
          {renderWheel(wheelRefs[0], -0.42, 0.58)}
          {renderWheel(wheelRefs[1],  0.42, 0.58)}
        </group>
      ))}
      {interactiveWrapper('wheels_right', exWheelR, [0, 0.315, -0.58], (
        <group>
          {renderWheel(wheelRefs[2], -0.42,-0.58)}
          {renderWheel(wheelRefs[3],  0.42,-0.58)}
        </group>
      ))}

      {/* ── Seed hopper & Guide Tube ─────────────────────────────────────── */}
      {interactiveWrapper('seed_hopper', exHopper, [-0.24, 0.80, 0], (
        <group>
          {/* Main Hopper Cone */}
          <mesh castShadow position={[-0.24, 0.80, 0]} material={M.hopper}>
            <cylinderGeometry args={[0.26, 0.16, 0.45, 20]} />
          </mesh>
          
          {/* Seed Pile inside Hopper (Maize / Barley) */}
          {seedsRemaining > 0 && selectedCrop !== 'WHEAT' && (
            <mesh 
              position={[-0.24, 0.80 + (0.45/2) - (0.45 * (1 - (seedsRemaining / 10000)) / 2) - 0.02, 0]} 
              material={selectedCrop === 'MAIZE' ? M.maizePile : M.barleyPile}
            >
              <cylinderGeometry args={[
                0.25 - 0.09 * (1 - (seedsRemaining / 10000)), // Top radius decreases as it gets lower
                0.16, // Bottom radius
                0.45 * (seedsRemaining / 10000), // Height based on remaining seeds
                20
              ]} />
            </mesh>
          )}

          {/* Dynamic Wheat Seed Pile inside Hopper (Realistic Kernels) */}
          {seedsRemaining > 0 && selectedCrop === 'WHEAT' && (
            <instancedMesh
              ref={hopperSeedsRef}
              args={[wheatGeo, wheatMat, hopperSeeds.length]}
              castShadow
            />
          )}

          <mesh position={[-0.24, 1.025, 0]} rotation={[Math.PI/2, 0, 0]}>
            <torusGeometry args={[0.255, 0.018, 10, 28]} />
            <meshStandardMaterial color="#c94f00" roughness={0.35} metalness={0.05} />
          </mesh>
          {/* Seed Dispenser Interface */}
          <mesh position={[-0.01, 0.80, 0]}>
            <boxGeometry args={[0.012, 0.32, 0.042]} />
            <meshStandardMaterial color="#ff6b1a" emissive="#d35400" emissiveIntensity={1.2} transparent opacity={0.85} />
          </mesh>
          {/* Seed Guide Tube (Drops down through the chassis) */}
          <mesh castShadow position={[0, 0.20, 0]} material={M.darkPlastic}>
            <cylinderGeometry args={[0.02, 0.02, 0.20, 16]} />
          </mesh>
        </group>
      ))}

      {/* ── OLED Screen ────────────────────────────────────────────────── */}
      {interactiveWrapper('oled_display', exOLED, [-0.58, 0.68, 0], (
        <group>
          <mesh position={[-0.58, 0.68, 0]} material={M.darkPlastic}>
            <boxGeometry args={[0.1, 0.04, 0.2]} />
          </mesh>
          <group position={[-0.58, 0.78, 0]} rotation={[0, Math.PI, Math.PI / 6]}>
            <mesh material={M.darkPlastic}><boxGeometry args={[0.06, 0.22, 0.44]} /></mesh>
            <mesh position={[0.028, 0, 0]}><boxGeometry args={[0.002, 0.19, 0.4]} /><meshBasicMaterial color="#00aaff" transparent opacity={0.06} /></mesh>
            <mesh position={[0.031, 0, 0]} rotation={[0, Math.PI/2, 0]}>
              <planeGeometry args={[0.42, 0.2]} />
              <meshBasicMaterial map={screenTexture} />
            </mesh>
          </group>
        </group>
      ))}

      {/* ── Antenna ────────────────────────────────────────────────────── */}
      {interactiveWrapper('bluetooth_antenna', exAntenna, [0.32, 0.72, 0.32], (
        <group position={[0.32, 0.72, 0.32]} ref={antennaRodRef}>
          <mesh material={M.metal}><cylinderGeometry args={[0.010, 0.013, 0.30, 8]} /></mesh>
          <mesh ref={antennaTipRef} position={[0, 0.18, 0]} material={M.antennaTip}><sphereGeometry args={[0.042, 14, 14]} /></mesh>
        </group>
      ))}

      {/* ── LED Headlights ─────────────────────────────────────────────── */}
      <group position={[0, 0, 0]}>
        {[[-0.27], [0.27]].map(([zOff], i) => (
          <group key={i} position={[0.66, 0.37, zOff]} rotation={[0, 0, -Math.PI / 14]}>
            <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.062, 0.012, 10, 20]} /><meshStandardMaterial color="#3a3a38" roughness={0.6} metalness={0.5} /></mesh>
            <mesh rotation={[0, -Math.PI / 2, 0]} material={M.headlightHousing}><cylinderGeometry args={[0.058, 0.038, 0.06, 14, 1, true]} /></mesh>
            <mesh position={[-0.03, 0, 0]} rotation={[0, Math.PI / 2, 0]}><circleGeometry args={[0.038, 14]} /><meshStandardMaterial color="#555550" roughness={0.5} metalness={0.6} /></mesh>
            <mesh ref={i === 0 ? headlightL : headlightR} position={[0.032, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={M.headlight}><circleGeometry args={[0.056, 16]} /></mesh>
            {isNight && !isShowcase && (
              <pointLight position={[0.15, 0, 0]} color="#fff8e0" intensity={2.2} distance={5.5} decay={2} castShadow={false} />
            )}
          </group>
        ))}
      </group>

    </group>
  );
}
