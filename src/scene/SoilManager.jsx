import React, { useRef, useMemo, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useRobotState } from '../simulation/useRobotState.jsx';

// MAX segments to keep in memory (2500 segments = ~250 meters of furrow)
const MAX_SEGMENTS = 3000;

export default function SoilManager() {
  const { botPosition, botRotation, deployProgress, isStopped } = useRobotState();
  
  const openMeshRef = useRef();
  const closedMeshRef = useRef();
  
  // Keep track of segments without React state to avoid massive re-renders
  const segments = useRef([]);
  const lastFrontPos = useRef({ x: 0, z: 0 });
  const dummy = useMemo(() => new THREE.Object3D(), []);

  useFrame(() => {
    // Both blades deploy together via deployProgress. 
    // Usually deployProgress > 0.8 means mechanically engaged with soil.
    const isEngaged = deployProgress.current > 0.8;
    
    const heading = botRotation.current;
    
    // Calculate world positions for the front and rear blades
    // (Robot local forward is +X, offset is +0.50 for front blade, -0.45 for rear blade)
    const frontX = botPosition.current.x + 0.50 * Math.cos(heading);
    const frontZ = botPosition.current.z - 0.50 * Math.sin(heading);
    
    const rearX = botPosition.current.x - 0.45 * Math.cos(heading);
    const rearZ = botPosition.current.z + 0.45 * Math.sin(heading);

    // If robot is moving and engaged, drop OPEN segments at front blade
    if (isEngaged && !isStopped.current) {
      const dist = Math.hypot(frontX - lastFrontPos.current.x, frontZ - lastFrontPos.current.z);
      if (dist > 0.08) { // Drop every 8cm for a continuous look
        segments.current.push({
          x: frontX,
          z: frontZ,
          heading: heading,
          state: 'OPEN'
        });
        
        if (segments.current.length > MAX_SEGMENTS) {
          segments.current.shift();
        }
        
        lastFrontPos.current = { x: frontX, z: frontZ };
      }
    }

    // Rear Closer: convert OPEN segments to CLOSED if they are near the rear blade
    if (isEngaged) {
      for (let i = Math.max(0, segments.current.length - 150); i < segments.current.length; i++) {
        const seg = segments.current[i];
        if (seg.state === 'OPEN') {
          // Check distance to rear blade
          const distToRear = Math.hypot(seg.x - rearX, seg.z - rearZ);
          if (distToRear < 0.15) {
            seg.state = 'CLOSED';
          }
        }
      }
    }

    // Update Instanced Meshes
    if (openMeshRef.current && closedMeshRef.current) {
      let openCount = 0;
      let closedCount = 0;

      for (let i = 0; i < segments.current.length; i++) {
        const seg = segments.current[i];
        
        // Orient the mesh along the furrow
        dummy.position.set(seg.x, 0.005, seg.z);
        dummy.rotation.set(0, seg.heading, 0);
        dummy.updateMatrix();

        if (seg.state === 'OPEN') {
          openMeshRef.current.setMatrixAt(openCount++, dummy.matrix);
        } else {
          closedMeshRef.current.setMatrixAt(closedCount++, dummy.matrix);
        }
      }

      openMeshRef.current.count = openCount;
      openMeshRef.current.instanceMatrix.needsUpdate = true;

      closedMeshRef.current.count = closedCount;
      closedMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* OPEN Furrow: Deep, dark V-trench */}
      <instancedMesh ref={openMeshRef} args={[null, null, MAX_SEGMENTS]} receiveShadow>
        <boxGeometry args={[0.1, 0.02, 0.12]} />
        <meshStandardMaterial color="#1a140f" roughness={1.0} metalness={0.0} />
      </instancedMesh>

      {/* CLOSED Furrow: Slightly raised, rough dirt mound */}
      <instancedMesh ref={closedMeshRef} args={[null, null, MAX_SEGMENTS]} receiveShadow>
        <boxGeometry args={[0.1, 0.03, 0.15]} />
        <meshStandardMaterial color="#2d2218" roughness={0.9} metalness={0.0} />
      </instancedMesh>
    </group>
  );
}
