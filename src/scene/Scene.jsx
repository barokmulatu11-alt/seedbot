/**
 * @file Scene.jsx — Cinematic photorealistic scene (stable, no postprocessing crash)
 * ACES filmic tone mapping, Sky, PBR lighting, contact shadows.
 */

import React, { useRef, Suspense } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Sky, ContactShadows, Clouds, Cloud, Stars } from '@react-three/drei';
import * as THREE from 'three';
import Field from './Field.jsx';
import RobotModel from './RobotModel.jsx';
import SeedMarkers from './SeedMarkers.jsx';
import PathController from './PathController.jsx';
import FarmDecorations from './FarmDecorations.jsx';
import SoilManager from './SoilManager.jsx';
import { useRobotState } from '../simulation/useRobotState.jsx';

// ─── Cinematic lighting setup ─────────────────────────────────────────────────
function SunLight() {
  const { isNight } = useRobotState();

  if (isNight) {
    return (
      <>
        {/* Soft cool moonlight */}
        <directionalLight
          castShadow
          intensity={0.45}
          position={[10, 25, 8]}
          color="#bfdbfe"
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-24}
          shadow-camera-right={24}
          shadow-camera-top={24}
          shadow-camera-bottom={-24}
          shadow-camera-near={0.5}
          shadow-camera-far={90}
          shadow-bias={-0.0003}
          shadow-normalBias={0.025}
        />
        {/* Fill light from opposite direction (dim blue) */}
        <directionalLight
          intensity={0.15}
          position={[-14, 20, -18]}
          color="#1e3a8a"
        />
        {/* Deep blue ground bounce */}
        <hemisphereLight
          args={["#1e293b", "#090d16", 0.18]}
        />
        {/* Soft ambient (very dark sky color) */}
        <ambientLight intensity={0.05} color="#0f172a" />
      </>
    );
  }

  return (
    <>
      {/* Primary golden-hour sun */}
      <directionalLight
        castShadow
        intensity={2.4}
        position={[18, 28, 10]}
        color="#fde68a"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={0.5}
        shadow-camera-far={90}
        shadow-bias={-0.0003}
        shadow-normalBias={0.025}
      />
      {/* Cool sky fill from opposite direction */}
      <directionalLight
        intensity={0.5}
        position={[-14, 20, -18]}
        color="#bfdbfe"
      />
      {/* Warm ground bounce */}
      <hemisphereLight
        args={["#fde68a", "#8b5e3c", 0.4]}
      />
      {/* Soft ambient */}
      <ambientLight intensity={0.14} color="#fffbeb" />
    </>
  );
}

// ─── Unified camera controller ─────────────────────────────────────────────────
function CameraController() {
  const { botPosition, botRotation, cameraMode } = useRobotState();
  const { camera } = useThree();
  const orbitRef = useRef();
  const prevMode = useRef(cameraMode);
  const shakeT   = useRef(0);

  useFrame((_, delta) => {
    const px = botPosition.current.x;
    const pz = botPosition.current.z;
    const heading = botRotation.current;

    if (cameraMode === 'FREE') {
      if (prevMode.current !== 'FREE' && orbitRef.current) {
        const bx = px - Math.cos(heading) * 7;
        const bz = pz + Math.sin(heading) * 7;
        camera.position.set(bx, 5, bz);
        orbitRef.current.target.set(px, 0.5, pz);
        orbitRef.current.update();
      }
      prevMode.current = 'FREE';
      return;
    }

    prevMode.current = cameraMode;

    const D = 5.5, H = 2.2;
    let camX, camZ;
    if (cameraMode === 'FRONT') {
      camX = px + Math.cos(heading) * D;
      camZ = pz - Math.sin(heading) * D;
    } else if (cameraMode === 'SIDE') {
      camX = px + Math.sin(heading) * D;
      camZ = pz + Math.cos(heading) * D;
    } else {
      camX = px - Math.cos(heading) * D;
      camZ = pz + Math.sin(heading) * D;
    }

    // Subtle handheld micro-shake
    shakeT.current += delta;
    const shk = 0.004;
    const sx = Math.sin(shakeT.current * 2.5) * shk;
    const sy = Math.sin(shakeT.current * 3.3) * shk * 0.5;

    const t = Math.min(delta * 5, 1.0);
    camera.position.x += (camX + sx - camera.position.x) * t;
    camera.position.y += (H + sy - camera.position.y) * t;
    camera.position.z += (camZ - camera.position.z) * t;
    camera.lookAt(px, 0.4, pz);

    // 38mm cinematic focal length
    if (Math.abs(camera.fov - 38) > 0.1) {
      camera.fov = THREE.MathUtils.lerp(camera.fov, 38, delta * 4);
      camera.updateProjectionMatrix();
    }
  });

  return (
    <OrbitControls
      ref={orbitRef}
      enabled={cameraMode === 'FREE'}
      enableDamping
      dampingFactor={0.08}
      minDistance={2}
      maxDistance={42}
      maxPolarAngle={Math.PI / 2 - 0.02}
      enablePan
      screenSpacePanning
    />
  );
}

// ─── Main Scene ───────────────────────────────────────────────────────────────
export default function Scene({ speedStep, rateStep, connectionState }) {
  const { isNight } = useRobotState();

  return (
    <div style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 }}>
      <Canvas
        shadows="soft"
        gl={{
          antialias: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: isNight ? 0.8 : 1.05,
          outputColorSpace: THREE.SRGBColorSpace,
          powerPreference: 'high-performance',
        }}
        camera={{ fov: 38, position: [12, 8, 12], near: 0.1, far: 160 }}
        dpr={[1, 1.5]}
      >
        {/* Sky */}
        {isNight ? (
          <>
            <Sky
              sunPosition={[0, -2, 10]} // Sun set below horizon
              turbidity={10}
              rayleigh={0.1}
              mieCoefficient={0.05}
              mieDirectionalG={0.95}
            />
            <Stars radius={100} depth={50} count={5000} factor={4} saturation={0} fade speed={1} />
            <mesh position={[10, 25, 8]}>
              <sphereGeometry args={[1.5, 32, 32]} />
              <meshBasicMaterial color="#e2e8f0" />
            </mesh>
            <Clouds material={THREE.MeshBasicMaterial}>
              <Cloud segments={30} bounds={[100, 20, 100]} volume={10} color="#1e293b" opacity={0.4} position={[0, 40, 0]} />
            </Clouds>
          </>
        ) : (
          <>
            <Sky
              sunPosition={[18, 8, 10]}
              turbidity={4}
              rayleigh={1.6}
              mieCoefficient={0.004}
              mieDirectionalG={0.82}
            />
            <Clouds material={THREE.MeshBasicMaterial}>
              <Cloud segments={40} bounds={[100, 20, 100]} volume={15} color="#ffffff" opacity={0.8} position={[0, 40, 0]} />
            </Clouds>
          </>
        )}

        {/* Lighting */}
        <SunLight />

        {/* Soft contact shadow under robot */}
        <ContactShadows
          position={[0, 0.006, 0]}
          opacity={isNight ? 0.35 : 0.52}
          scale={32}
          blur={2.4}
          far={1.6}
          resolution={512}
          color={isNight ? "#110b05" : "#3d1f08"}
        />

        {/* World elements */}
        <Suspense fallback={null}>
          <Field />
          <FarmDecorations />
      
          {/* Dynamic Soil Manager for Trench/Furrow Simulation */}
          <SoilManager />

          {/* Interactive Path / Seeds */}
          <RobotModel speedStep={speedStep} rateStep={rateStep} connectionState={connectionState} />
          <SeedMarkers />
          <PathController speedStep={speedStep} rateStep={rateStep} connectionState={connectionState} />
        </Suspense>

        {/* Camera */}
        <CameraController />
      </Canvas>
    </div>
  );
}
