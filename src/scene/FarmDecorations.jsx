/**
 * @file FarmDecorations.jsx — Cinematic photorealistic farm environment
 * Wind-animated trees, corn rows, fence lines, irrigation pipe, windmill,
 * and PBR animals. All ref bugs fixed.
 */

import React, { useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Text, useGLTF } from '@react-three/drei';
import { useRobotState } from '../simulation/useRobotState.jsx';

// ─── Wind-animated tree ──────────────────────────────────────────────────────
function Tree({ position, scale = 1.0, phase = 0 }) {
  const crownRef = useRef();
  useFrame((state) => {
    if (!crownRef.current) return;
    const t = state.clock.getElapsedTime();
    crownRef.current.rotation.x = Math.sin(t * 1.2 + phase) * 0.025;
    crownRef.current.rotation.z = Math.sin(t * 0.9 + phase + 1) * 0.018;
  });
  return (
    <group position={position} scale={[scale, scale, scale]}>
      <mesh castShadow receiveShadow position={[0, 1.1, 0]}>
        <cylinderGeometry args={[0.18, 0.28, 2.2, 8]} />
        <meshStandardMaterial color="#5c4a2a" roughness={0.92} metalness={0.02} />
      </mesh>
      <group ref={crownRef} position={[0, 2.8, 0]}>
        <mesh castShadow>
          <sphereGeometry args={[1.45, 10, 10]} />
          <meshStandardMaterial color="#2d5e1e" roughness={0.82} />
        </mesh>
        <mesh castShadow position={[0.35, 0.6, 0.2]}>
          <sphereGeometry args={[0.88, 8, 8]} />
          <meshStandardMaterial color="#3a6e24" roughness={0.82} />
        </mesh>
        <mesh castShadow position={[-0.3, 0.5, -0.15]}>
          <sphereGeometry args={[0.78, 8, 8]} />
          <meshStandardMaterial color="#254e18" roughness={0.88} />
        </mesh>
      </group>
    </group>
  );
}

// ─── Wooden fence section ────────────────────────────────────────────────────
function FenceSection({ from, to, posts = 4 }) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const len = Math.sqrt(dx * dx + dz * dz);
  const angle = Math.atan2(dz, dx);
  const cx = (from[0] + to[0]) / 2;
  const cz = (from[1] + to[1]) / 2;
  const postPositions = [];
  for (let i = 0; i <= posts; i++) {
    postPositions.push([from[0] + (dx / posts) * i, from[1] + (dz / posts) * i]);
  }
  return (
    <group>
      {[0.45, 0.72].map((h, i) => (
        <mesh key={i} position={[cx, h, cz]} rotation={[0, -angle, 0]}>
          <boxGeometry args={[len, 0.055, 0.04]} />
          <meshStandardMaterial color="#7a6548" roughness={0.92} metalness={0.03} />
        </mesh>
      ))}
      {postPositions.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.42, z]} castShadow>
          <boxGeometry args={[0.09, 0.85, 0.09]} />
          <meshStandardMaterial color="#5e4a30" roughness={0.94} metalness={0.02} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Windmill with animated blades ───────────────────────────────────────────
function Windmill({ position }) {
  const bladesRef = useRef();
  useFrame((state) => {
    if (bladesRef.current) {
      bladesRef.current.rotation.z = state.clock.getElapsedTime() * 0.8;
    }
  });
  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[0, 3.5, 0]}>
        <cylinderGeometry args={[0.25, 0.45, 7.0, 8]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.55} metalness={0.45} />
      </mesh>
      <mesh castShadow position={[0, 7.2, 0]}>
        <boxGeometry args={[0.6, 0.5, 0.5]} />
        <meshStandardMaterial color="#d1d5db" roughness={0.5} metalness={0.4} />
      </mesh>
      <group ref={bladesRef} position={[0.3, 7.2, 0]} rotation={[0, Math.PI / 2, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} castShadow rotation={[0, 0, (i * Math.PI * 2) / 3]} position={[0, 1.1, 0]}>
            <boxGeometry args={[0.12, 2.2, 0.04]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.45} metalness={0.3} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// ─── Irrigation pipe ─────────────────────────────────────────────────────────
function IrrigationPipe({ position, length = 12 }) {
  return (
    <group position={position} rotation={[0, Math.PI / 6, 0]}>
      <mesh castShadow receiveShadow rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.06, 0.06, length, 8]} />
        <meshStandardMaterial color="#9ca3af" roughness={0.35} metalness={0.65} />
      </mesh>
      {Array.from({ length: 5 }).map((_, i) => (
        <group key={i} position={[0, 0, -length / 2 + (length / 4) * i]}>
          <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.03, 0.03, 0.35, 6]} />
            <meshStandardMaterial color="#6b7280" roughness={0.4} metalness={0.7} />
          </mesh>
        </group>
      ))}
      {[-length / 2 + 1, length / 2 - 1].map((z, i) => (
        <mesh key={i} position={[0, -0.5, z]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5, 0.06, 6, 16]} />
          <meshStandardMaterial color="#374151" roughness={0.7} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

// ─── Corn/maize stalks — instanced to avoid per-stalk ref issues ───────────
function CornStalkRow({ z, count = 20 }) {
  const meshRef  = useRef();
  const leavesRef = useRef();

  // Precompute all stalk data once
  const stalkData = useMemo(() => {
    const arr = [];
    for (let i = 0; i < count; i++) {
      arr.push({
        x: -14 + i * (28 / count) + (Math.random() - 0.5) * 0.12,
        h: 0.8 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }
    return arr;
  }, [count]);

  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Initialize stalk matrices
  React.useEffect(() => {
    if (!meshRef.current) return;
    for (let i = 0; i < stalkData.length; i++) {
      const { x, h, phase } = stalkData[i];
      dummy.position.set(x, h / 2, z);
      dummy.rotation.set(0, phase, 0);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [stalkData, z]);

  // Animate sway via rotation — update stalk positions each frame
  useFrame((state) => {
    if (!meshRef.current) return;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < stalkData.length; i++) {
      const { x, h, phase } = stalkData[i];
      dummy.position.set(x, h / 2, z);
      dummy.rotation.set(Math.sin(t * 1.3 + phase) * 0.04, phase, Math.sin(t * 1.0 + phase + 1) * 0.03);
      dummy.scale.set(1, h, 1);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh ref={meshRef} args={[null, null, count]} castShadow>
      <cylinderGeometry args={[0.025, 0.035, 1, 5]} />
      <meshStandardMaterial color="#4a7c20" roughness={0.75} />
    </instancedMesh>
  );
}

// ─── PBR Cow with animated head ────────────────────────────────────────────
function Cow({ position, rotation = 0 }) {
  const headRef = useRef();
  useFrame((state) => {
    if (headRef.current) {
      headRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 0.4) * 0.15;
    }
  });
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[[-0.3,-0.18],[-0.3,0.18],[0.3,-0.18],[0.3,0.18]].map(([x,z],i) => (
        <mesh key={i} position={[x, 0.22, z]} castShadow>
          <cylinderGeometry args={[0.06, 0.07, 0.44, 7]} />
          <meshStandardMaterial color="#1c1a18" roughness={0.85} />
        </mesh>
      ))}
      <mesh position={[0, 0.62, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.88, 0.56, 0.5]} />
        <meshStandardMaterial color="#f5f0e8" roughness={0.8} />
      </mesh>
      {/* Black spot */}
      <mesh position={[0.18, 0.63, 0.252]}>
        <boxGeometry args={[0.28, 0.32, 0.01]} />
        <meshStandardMaterial color="#111010" roughness={0.9} />
      </mesh>
      <group ref={headRef} position={[0.46, 0.78, 0]}>
        <mesh castShadow>
          <boxGeometry args={[0.34, 0.33, 0.31]} />
          <meshStandardMaterial color="#f5f0e8" roughness={0.82} />
        </mesh>
        <mesh position={[0.24, -0.06, 0]}>
          <boxGeometry args={[0.13, 0.17, 0.25]} />
          <meshStandardMaterial color="#f4c0b0" roughness={0.78} />
        </mesh>
      </group>
    </group>
  );
}

// ─── Sheep ────────────────────────────────────────────────────────────────────
function Sheep({ position, rotation = 0 }) {
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {[[-0.2,-0.12],[-0.2,0.12],[0.2,-0.12],[0.2,0.12]].map(([x,z],i) => (
        <mesh key={i} position={[x, 0.16, z]} castShadow>
          <cylinderGeometry args={[0.038, 0.042, 0.32, 6]} />
          <meshStandardMaterial color="#1a1815" roughness={0.9} />
        </mesh>
      ))}
      <mesh position={[0, 0.47, 0]} castShadow>
        <sphereGeometry args={[0.3, 10, 10]} />
        <meshStandardMaterial color="#f0ece4" roughness={0.96} />
      </mesh>
      <mesh position={[0, 0.48, 0]} castShadow>
        <boxGeometry args={[0.65, 0.46, 0.46]} />
        <meshStandardMaterial color="#ede9e0" roughness={0.96} />
      </mesh>
      <mesh position={[0.36, 0.56, 0]} castShadow>
        <boxGeometry args={[0.22, 0.21, 0.2]} />
        <meshStandardMaterial color="#1c1918" roughness={0.9} />
      </mesh>
    </group>
  );
}


// ─── Custom Scarecrow Model ───────────────────────────────────────────────────
function Scarecrow({ position, rotation = 0 }) {
  const { scene } = useGLTF('/tung_tung_tung_sahur.glb');
  const groupRef = useRef();

  const clone = useMemo(() => {
    const cloned = scene.clone();
    cloned.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
      }
    });
    return cloned;
  }, [scene]);

  useFrame((state) => {
    if (!groupRef.current) return;
    const t = state.clock.getElapsedTime();
    // Subtle swaying in the wind
    groupRef.current.rotation.z = Math.sin(t * 0.8) * 0.02;
    groupRef.current.rotation.x = Math.sin(t * 0.5) * 0.01;
  });

  return (
    <group position={position} rotation={[0, rotation, 0]} ref={groupRef}>
      {/* If the model is too big/small, you can change the scale value here */}
      <primitive object={clone} scale={0.15} />
    </group>
  );
}
useGLTF.preload('/tung_tung_tung_sahur.glb');

// ─── Corner Light Pole ────────────────────────────────────────────────────────
function LightPole({ position, rotation = 0 }) {
  const { isNight } = useRobotState();

  return (
    <group position={position} rotation={[0, rotation, 0]}>
      {/* Concrete base pedestal */}
      <mesh castShadow receiveShadow position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.16, 0.20, 0.4, 8]} />
        <meshStandardMaterial color="#6b7280" roughness={0.9} />
      </mesh>

      {/* Main metal pole */}
      <mesh castShadow position={[0, 2.0, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 3.6, 8]} />
        <meshStandardMaterial color="#475569" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Angled arm bracket pointing inward */}
      <mesh castShadow position={[0.2, 3.75, 0]} rotation={[0, 0, -Math.PI / 12]}>
        <boxGeometry args={[0.5, 0.05, 0.05]} />
        <meshStandardMaterial color="#334155" metalness={0.8} roughness={0.3} />
      </mesh>

      {/* Lamp fixture head */}
      <mesh castShadow position={[0.42, 3.62, 0]}>
        <boxGeometry args={[0.22, 0.08, 0.14]} />
        <meshStandardMaterial color="#1e293b" roughness={0.7} />
      </mesh>

      {/* Bulb emitting light */}
      <mesh position={[0.42, 3.57, 0]}>
        <boxGeometry args={[0.18, 0.01, 0.11]} />
        <meshStandardMaterial
          color={isNight ? "#fffae0" : "#4b5563"}
          emissive={isNight ? "#fff8d0" : "#000000"}
          emissiveIntensity={isNight ? 5.0 : 0.0}
        />
      </mesh>

      {/* Point light casting down onto ground at night */}
      {isNight && (
        <pointLight
          position={[0.42, 3.4, 0]}
          color="#ffeed0"
          intensity={3.5}
          distance={15}
          decay={1.8}
          castShadow
          shadow-bias={-0.0008}
          shadow-mapSize-width={512}
          shadow-mapSize-height={512}
        />
      )}
    </group>
  );
}

// ─── Huge Sign ───────────────────────────────────────────────────────────────
function HugeSign({ position, rotation }) {
  return (
    <group position={position} rotation={rotation}>
      {/* Posts */}
      <mesh position={[-3.3, 2, -0.1]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 4, 8]} />
        <meshStandardMaterial color="#5e4a30" roughness={0.94} metalness={0.02} />
      </mesh>
      <mesh position={[3.3, 2, -0.1]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, 4, 8]} />
        <meshStandardMaterial color="#5e4a30" roughness={0.94} metalness={0.02} />
      </mesh>
      
      {/* Sign Board */}
      <mesh position={[0, 4, 0]} castShadow receiveShadow>
        <boxGeometry args={[7.5, 3.2, 0.2]} />
        <meshStandardMaterial color="#222222" roughness={0.8} metalness={0.1} />
      </mesh>
      
      {/* Text */}
      <Text
        position={[0, 4, 0.11]}
        fontSize={1.5}
        color="#f1f5f9"
        anchorX="center"
        anchorY="middle"
        outlineWidth={0.02}
        outlineColor="#000000"
      >
        67 farm
      </Text>
    </group>
  );
}

// ─── Main export ──────────────────────────────────────────────────────────────
export default function FarmDecorations() {
  return (
    <group>
      {/* Huge Sign (Placed in front of the robot's starting path, facing the camera) */}
      <HugeSign position={[25, 0, -10.5]} rotation={[0, -Math.PI / 2, 0]} />

      {/* Windmill */}
      <Windmill position={[30, 0, -28]} />

      {/* Treeline */}
      <Tree position={[-28, 0, 14]}  scale={1.6} phase={0.0} />
      <Tree position={[-32, 0,  8]}  scale={1.9} phase={1.1} />
      <Tree position={[-30, 0,  0]}  scale={1.4} phase={2.3} />
      <Tree position={[-31, 0, -8]}  scale={1.7} phase={0.7} />
      <Tree position={[-29, 0,-16]}  scale={1.5} phase={1.8} />
      <Tree position={[ 30, 0, 16]}  scale={1.8} phase={0.4} />
      <Tree position={[ 32, 0,  8]}  scale={1.5} phase={1.5} />
      <Tree position={[ 31, 0, -4]}  scale={1.7} phase={2.0} />
      <Tree position={[ 29, 0,-14]}  scale={1.6} phase={0.9} />
      <Tree position={[  0, 0,-28]}  scale={2.0} phase={1.3} />
      <Tree position={[-10, 0,-30]}  scale={1.8} phase={0.2} />
      <Tree position={[ 10, 0,-30]}  scale={1.9} phase={1.9} />

      {/* Field boundary fences */}
      <FenceSection from={[-15, 12]} to={[ 15, 12]} posts={6} />
      <FenceSection from={[-15,-12]} to={[-15, 12]} posts={5} />
      <FenceSection from={[ 15,-12]} to={[ 15, 12]} posts={5} />
      <FenceSection from={[-15,-12]} to={[ 15,-12]} posts={6} />

      {/* Corner Light Poles */}
      <LightPole position={[-15.3, 0, -12.3]} rotation={Math.PI / 4} />
      <LightPole position={[ 15.3, 0, -12.3]} rotation={3 * Math.PI / 4} />
      <LightPole position={[-15.3, 0,  12.3]} rotation={-Math.PI / 4} />
      <LightPole position={[ 15.3, 0,  12.3]} rotation={-3 * Math.PI / 4} />

      {/* Corn rows outside boundary */}
      <CornStalkRow z={14.5} count={20} />
      <CornStalkRow z={15.6} count={20} />
      <CornStalkRow z={16.7} count={20} />
      <CornStalkRow z={-14.5} count={20} />
      <CornStalkRow z={-15.6} count={20} />

      {/* Irrigation sprinkler */}
      <IrrigationPipe position={[20, 0.6, -5]} length={14} />

      {/* Animals */}
      <Cow   position={[-22, 0,-10]} rotation={Math.PI / 3}   />
      <Cow   position={[-18, 0,-23]} rotation={-Math.PI / 4}  />
      <Cow   position={[-27, 0,  3]} rotation={Math.PI / 1.5} />
      <Sheep position={[-21, 0, -4]} rotation={-Math.PI / 2.5} />
      <Sheep position={[-24, 0, -8]} rotation={Math.PI / 6}   />
      <Sheep position={[-23, 0, -2]} rotation={Math.PI / 1.2} />
      <Sheep position={[-26, 0, -5]} rotation={-Math.PI / 8}  />

      {/* Humor Scarecrow (Custom Model) */}
      <Scarecrow position={[-16, 0, -14]} rotation={Math.PI / 3} />
    </group>
  );
}
