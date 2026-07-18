/**
 * @file PathController.jsx
 * @description Coordinates autonomous straight-row agricultural pathing (Boustrophedon) and drives kinematics.
 *
 * STATE MACHINE:
 *  0 → DRIVE_X:  Drive straight East or West along a tilled row (Z locked)
 *  1 → PIVOT_Z:  Pivot in place to face North or South
 *  2 → DRIVE_Z:  Drive straight to next row (X locked at pivot boundary)
 *  3 → PIVOT_X:  Pivot in place to face new East or West direction
 *  → back to 0
 */

import React, { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Constants from '../simulation/constants.js';
import { useRobotState } from '../simulation/useRobotState.jsx';

// Helper: wrap an angle into [-π, π]
function wrapAngle(a) {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export default function PathController({ speedStep, connectionState }) {
  const {
    isAutopilot,
    isSowing,
    botPosition,
    botRotation,
    leftWheelAngle,
    rightWheelAngle,
    servoAngle,
    servoCycleTime,
    seedTimer,
    isStopped,
    lastManualTime,
    manualDirection,
    currentLinearVelocity,
    currentAngularVelocity,
    setSeeds,
    setIsAutopilot,
    setIsSowing,
    autoState,
    targetRowZ,
    shiftDirection,
    targetXDirection,
    pivotX,
    seedSpacing,
    rowSpacing,
    deployProgress,
    seedsRemaining,
    setSeedsRemaining,
    lastSeedPosition
  } = useRobotState();

  // Visual guidance lines
  const pathLineGeometry = useMemo(() => {
    const points = [];
    const gap = rowSpacing / 100;
    const numRows = Math.floor(21 / gap) + 1;
    const rowsZ = Array.from({length: numRows}, (_, i) => -10.5 + i * gap);
    for (let r = 0; r < rowsZ.length; r++) {
      const z = rowsZ[r];
      if (r % 2 === 0) {
        points.push(new THREE.Vector3(-14, 0.015, z));
        points.push(new THREE.Vector3(14, 0.015, z));
      } else {
        points.push(new THREE.Vector3(14, 0.015, z));
        points.push(new THREE.Vector3(-14, 0.015, z));
      }
      if (r < rowsZ.length - 1) {
        const nextZ = rowsZ[r + 1];
        const bridgeX = (r % 2 === 0) ? 14 : -14;
        points.push(new THREE.Vector3(bridgeX, 0.015, nextZ));
      }
    }
    return new THREE.BufferGeometry().setFromPoints(points);
  }, [rowSpacing]);

  useFrame((state, delta) => {
    if (connectionState !== 'CONNECTED') return;

    const dt = Math.min(delta, 0.05);
    const now = Date.now();
    const isManualInput = manualDirection.current !== 'S';

    const timeSinceManual = now - lastManualTime.current;
    const autopilotShouldActive =
      !isStopped.current &&
      !isManualInput &&
      timeSinceManual > Constants.OVERRIDE_GRACE_PERIOD_MS;

    if (isAutopilot !== autopilotShouldActive) {
      setIsAutopilot(autopilotShouldActive);
      if (autopilotShouldActive) {
        // Snap targetRowZ to the closest row to prevent visual teleport jumps when resuming
        const gap = rowSpacing / 100;
        const numRows = Math.floor(21 / gap) + 1;
        const rowsZ = Array.from({length: numRows}, (_, i) => -10.5 + i * gap);
        const closestZ = rowsZ.reduce((prev, curr) =>
          Math.abs(curr - botPosition.current.z) < Math.abs(prev - botPosition.current.z) ? curr : prev
        );
        targetRowZ.current = closestZ;
        autoState.current = 0;
      }
    }

    if (isSowing !== !isStopped.current) {
      setIsSowing(!isStopped.current);
    }

    let px = botPosition.current.x;
    let pz = botPosition.current.z;
    let heading = botRotation.current;

    const pwm = 25 + Math.round((speedStep * 230) / 9);
    const targetMaxSpeed = pwm * Constants.WORLD_UNITS_PER_PWM;
    const turnRate = 2.2; // rad/s fast pivot

    let targetLinear = 0;
    let targetAngular = 0;

    if (!isStopped.current) {
      if (autopilotShouldActive) {
        // ─────────────────────────────────────────────────────
        // BOUSTROPHEDON STATE MACHINE
        // ─────────────────────────────────────────────────────
        const BOUNDS = 14.0;
        const ROW_GAP = rowSpacing / 100;

        switch (autoState.current) {

          // ── STATE 0: Drive straight along X (East or West) ──────────────
          case 0: {
            const facingAngle = targetXDirection.current === 1 ? 0 : Math.PI;
            const err = wrapAngle(facingAngle - heading);

            // Correct heading while moving
            targetAngular = err * 6.0;
            targetLinear = targetMaxSpeed;

            // Clamp Z to the row so we don't drift
            pz = targetRowZ.current;

            // Reached the boundary?
            const atEnd =
              (targetXDirection.current === 1 && px >= BOUNDS - 0.1) ||
              (targetXDirection.current === -1 && px <= -BOUNDS + 0.1);

            if (atEnd) {
              // Snap to boundary
              px = targetXDirection.current === 1 ? BOUNDS : -BOUNDS;
              pivotX.current = px; // remember this X for the Z-travel leg

              // Advance to the next row Z
              let nextZ = targetRowZ.current + ROW_GAP * shiftDirection.current;
              // Clamp field: rows go from -10.5 to +9.5
              if (nextZ > 10.0) {
                shiftDirection.current = -1;
                nextZ = targetRowZ.current + ROW_GAP * shiftDirection.current;
              }
              if (nextZ < -11.0) {
                shiftDirection.current = 1;
                nextZ = targetRowZ.current + ROW_GAP * shiftDirection.current;
              }
              targetRowZ.current = nextZ;
              targetLinear = 0;
              autoState.current = 1; // → pivot to face Z
            }
            break;
          }

          // ── STATE 1: Pivot in place to face North (+Z) or South (-Z) ────
          case 1: {
            targetLinear = 0;
            px = pivotX.current; // hold X while rotating

            const dz = targetRowZ.current - pz;
            // Z increases Southwards, Z decreases Northwards.
            // faceZ is -PI/2 (South) if dz >= 0, or PI/2 (North) if dz < 0.
            const faceZ = dz >= 0 ? -Math.PI / 2 : Math.PI / 2;
            const err = wrapAngle(faceZ - heading);

            if (Math.abs(err) < 0.08) {
              heading = faceZ;         // lock heading precisely
              targetAngular = 0;
              autoState.current = 2;  // → drive to next row
            } else {
              targetAngular = err > 0 ? turnRate : -turnRate;
            }
            break;
          }

          // ── STATE 2: Drive straight along Z to next row ─────────────────
          case 2: {
            px = pivotX.current; // lock X at boundary edge

            const dz = targetRowZ.current - pz;
            const faceZ = dz >= 0 ? -Math.PI / 2 : Math.PI / 2;
            const err = wrapAngle(faceZ - heading);

            targetAngular = err * 6.0; // small heading correction
            targetLinear = targetMaxSpeed;

            if (Math.abs(dz) < 0.25) {
              pz = targetRowZ.current; // snap to row
              targetLinear = 0;
              // Flip X direction for the new row
              targetXDirection.current = -targetXDirection.current;
              autoState.current = 3;  // → pivot to face new X direction
            }
            break;
          }

          // ── STATE 3: Pivot in place to face East (+X) or West (-X) ──────
          case 3: {
            targetLinear = 0;
            px = pivotX.current; // hold X while rotating
            pz = targetRowZ.current; // hold Z on the new row

            const faceX = targetXDirection.current === 1 ? 0 : Math.PI;
            const err = wrapAngle(faceX - heading);

            if (Math.abs(err) < 0.08) {
              heading = faceX;         // lock heading precisely
              targetAngular = 0;
              autoState.current = 0;  // → drive the new row
            } else {
              targetAngular = err > 0 ? turnRate : -turnRate;
            }
            break;
          }
        }

      } else if (isManualInput) {
        const turnRate = 1.8;
        switch (manualDirection.current) {
          case 'F': targetLinear = targetMaxSpeed; break;
          case 'B': targetLinear = -targetMaxSpeed; break;
          case 'L': targetAngular = turnRate; break;
          case 'R': targetAngular = -turnRate; break;
        }
      }
    }

    // ── Velocity smoothing ───────────────────────────────────────────────
    const accFactor = targetLinear !== 0 ? Constants.ACCELERATION : Constants.DECELERATION;
    currentLinearVelocity.current = THREE.MathUtils.lerp(
      currentLinearVelocity.current,
      targetLinear,
      dt * accFactor * 3.5
    );
    currentAngularVelocity.current = THREE.MathUtils.lerp(
      currentAngularVelocity.current,
      targetAngular,
      dt * Constants.ANGULAR_ACCELERATION
    );

    // ── Integrate position (only when not in coordinate-lock states) ─────
    heading += currentAngularVelocity.current * dt;

    // In states 1 & 3 (pure pivots) we don't advance position — the px/pz
    // values are already set by the state above.
    if (autoState.current === 0 || autoState.current === 2 || !autopilotShouldActive) {
      px += currentLinearVelocity.current * Math.cos(heading) * dt;
      pz -= currentLinearVelocity.current * Math.sin(heading) * dt;
    }

    // Clamp to field
    const limit = Constants.FIELD_BOUNDS;
    px = Math.max(-limit, Math.min(limit, px));
    pz = Math.max(-limit, Math.min(limit, pz));

    botPosition.current = { x: px, y: 0.0, z: pz };
    botRotation.current = (heading % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);

    // ── Wheel spin ───────────────────────────────────────────────────────
    const axleWidth = 1.16;
    const vL = currentLinearVelocity.current - currentAngularVelocity.current * (axleWidth / 2);
    const vR = currentLinearVelocity.current + currentAngularVelocity.current * (axleWidth / 2);
    leftWheelAngle.current  -= (vL / Constants.WHEEL_RADIUS) * dt;
    rightWheelAngle.current -= (vR / Constants.WHEEL_RADIUS) * dt;

    // ── Seed drop ────────────────────────────────────────────────────────
    const spacingM = seedSpacing / 100;
    
    if (!isStopped.current && Math.abs(currentLinearVelocity.current) > 0.01) {
      const dx = px - lastSeedPosition.current.x;
      const dz = pz - lastSeedPosition.current.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      
      if (distance >= spacingM) {
        const isDrivingStraight = !autopilotShouldActive || autoState.current === 0;

        // ONLY drop seeds if mechanisms are physically deployed and we have seeds remaining
        if (deployProgress.current > 0.8 && seedsRemaining > 0 && isDrivingStraight) {
          let dropX, dropZ;
          
          if (distance > spacingM * 1.5) {
            // Snap to current position to avoid rapid fire after a turn or teleport
            dropX = px;
            dropZ = pz;
          } else {
            // Exactly spacingM along the centerline from lastSeedPosition heading vector
            dropX = lastSeedPosition.current.x + spacingM * Math.cos(heading);
            dropZ = lastSeedPosition.current.z - spacingM * Math.sin(heading);
          }
          
          lastSeedPosition.current = { x: dropX, y: 0, z: dropZ };
          servoCycleTime.current = 0;
          setSeedsRemaining(prev => prev - 1);
          setSeeds(prev => {
            const list = [...prev, {
              id: Date.now() + Math.random(),
              x: dropX,
              z: dropZ,
              timePlanted: state.clock.getElapsedTime()
            }];
            if (list.length > 250) list.shift();
            return list;
          });
        } else {
          // Keep lastSeedPosition synced if we can't plant, so when we resume it starts planting from current
          lastSeedPosition.current = { x: px, y: 0, z: pz };
        }
      }
    } else {
       lastSeedPosition.current = { x: px, y: 0, z: pz };
    }

    // ── Servo gate cycling ───────────────────────────────────────────────
    if (servoCycleTime.current < 0.30) {
      servoCycleTime.current += dt;
      const c = servoCycleTime.current;
      const half = 0.15;
      if (c < half) {
        servoAngle.current = (c / half) * 70;
      } else if (c < 0.30) {
        servoAngle.current = 70 - ((c - half) / half) * 70;
      } else {
        servoAngle.current = 0;
      }
    }
  });

  return (
    <line geometry={pathLineGeometry}>
      <lineBasicMaterial
        attach="material"
        color="#d35400"
        transparent={true}
        opacity={0.18}
        linewidth={2}
      />
    </line>
  );
}
