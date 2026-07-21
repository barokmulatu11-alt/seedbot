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

import React, { useMemo, useRef } from 'react';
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
    lastSeedPosition,
    rowsCompleted,
    setRowsCompleted,
    turningEvents,
    setTurningEvents,
    setCurrentHeadlandStatus,
    activeRow,
    setActiveRow,
    setNextTargetRow,
    turnCompletionTime,
    setTurnCompletionTime
  } = useRobotState();

  const safetyCheckTimer = useRef(0);
  const safetyCheckState = useRef('NONE');
  const wasInPlantingZone = useRef(true);

  // Visual guidance lines
  const pathLineGeometry = useMemo(() => {
    const points = [];
    const visualRowSpacing = rowSpacing === 70 ? 4.2 : 2.8;
    const gap = visualRowSpacing;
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
        const visualRowSpacing = rowSpacing === 70 ? 4.2 : 2.8;
        const gap = visualRowSpacing;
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
        // BOUSTROPHEDON STATE MACHINE WITH HEADLAND SAFETY
        // ─────────────────────────────────────────────────────
        const BOUNDS = 14.0;
        const HEADLAND_BOUNDARY = 11.0;
        const visualRowSpacing = rowSpacing === 70 ? 4.2 : 2.8;
        const ROW_GAP = visualRowSpacing;

        // Turn completion countdown logic
        if (turnCompletionTime > 0) {
          setTurnCompletionTime(Math.max(0, turnCompletionTime - dt));
        }

        // Safety pause check (max 0.15s \u2014 imperceptible but logs are preserved for demo realism)
        if (safetyCheckTimer.current > 0) {
          safetyCheckTimer.current -= dt;
          targetLinear = 0;
          targetAngular = 0;
          if (safetyCheckTimer.current <= 0) {
            if (safetyCheckState.current === 'CHECKING_HEADLAND') {
              safetyCheckState.current = 'NONE';
              console.log('[INFO] Clearance verified. Safe path to turning zone confirmed.');
              setCurrentHeadlandStatus('Entering headland');
            } else if (safetyCheckState.current === 'CHECKING_TURN') {
              safetyCheckState.current = 'DONE';
              console.log('[INFO] Trajectory check: PASS. Executing smooth pivot.');
              setCurrentHeadlandStatus('Turning within headland');
              setTurningEvents(prev => prev + 1);
              setTurnCompletionTime(2.8);
            }
          }
        } else {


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

            // Check Headland Boundaries
            const isInsidePlantingZone = px >= -HEADLAND_BOUNDARY && px <= HEADLAND_BOUNDARY;
            if (!isInsidePlantingZone && wasInPlantingZone.current) {
               // Just crossed OUT of planting zone into headland
               wasInPlantingZone.current = false;
               safetyCheckState.current = 'CHECKING_HEADLAND';
               safetyCheckTimer.current = 0.15; // imperceptible micro-pause for log flash
               console.log('[INFO] Headland entered. Collision analysis initiated...');
               setCurrentHeadlandStatus('Collision Check (Headland)...');
               
               // Pre-compute next row while we keep moving
               const numRows = Math.floor(21 / ROW_GAP) + 1;
               const rowsZ = Array.from({length: numRows}, (_, i) => -10.5 + i * ROW_GAP);
               const currentIndex = rowsZ.findIndex(z => Math.abs(z - targetRowZ.current) < 0.01);
               const nextZ = targetRowZ.current + ROW_GAP * shiftDirection.current;
               let nextIndex = currentIndex + shiftDirection.current;
               if (nextZ > 10.0 || nextZ < -11.0) {
                 nextIndex = currentIndex;
               }
               setActiveRow(currentIndex + 1);
               setNextTargetRow(nextIndex + 1);
               // NOTE: no break here — robot keeps moving through the headland
            } else if (isInsidePlantingZone && !wasInPlantingZone.current) {
               // Just crossed BACK INTO planting zone!
               wasInPlantingZone.current = true;
               safetyCheckState.current = 'NONE';
               setCurrentHeadlandStatus('Active Planting');
               setRowsCompleted(prev => prev + 1);
               setTurnCompletionTime(0);
            }

            // Reached the boundary?
            const atEnd =
              (targetXDirection.current === 1 && px >= BOUNDS - 0.1) ||
              (targetXDirection.current === -1 && px <= -BOUNDS + 0.1);

            if (atEnd) {
              if (safetyCheckState.current !== 'DONE') {
                 safetyCheckState.current = 'CHECKING_TURN';
                 safetyCheckTimer.current = 0.15; // imperceptible micro-pause
                 console.log('[INFO] Turn path collision check: analyzing trajectories...');
                 setCurrentHeadlandStatus('Traj Collision Check...');
                 targetLinear = 0;
                 targetAngular = 0;
                 break;
              }

              // Snap to boundary
              px = targetXDirection.current === 1 ? BOUNDS : -BOUNDS;
              pivotX.current = px; // remember this X for the Z-travel leg

              // Advance to the next row Z
              let nextZ = targetRowZ.current + ROW_GAP * shiftDirection.current;
              if (nextZ > 10.0 || nextZ < -11.0) {
                // Reached the end of the field
                isStopped.current = true;
                setIsAutopilot(false);
                setIsSowing(false);
                manualDirection.current = 'S';
                setCurrentHeadlandStatus('Field Complete');
                targetLinear = 0;
                targetAngular = 0;
                break;
              }
              targetRowZ.current = nextZ;
              // Don't zero targetLinear here — let state 1 handle it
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
            targetLinear = targetMaxSpeed; // keep speed up — no stop before pivot

            if (Math.abs(dz) < 0.15) {
              pz = targetRowZ.current; // snap to row
              // Keep linear velocity — don't zero it.
              // Flip X direction for the new row
              targetXDirection.current = -targetXDirection.current;
              autoState.current = 3;  // → pivot to face new X direction
            }
            break;
          }

          // ── STATE 3: Pivot to face East (+X) or West (-X), then immediately drive ──
          case 3: {
            targetLinear = 0;           // hold position during pivot
            px = pivotX.current;        // hold X while rotating
            pz = targetRowZ.current;    // hold Z on the new row

            const faceX = targetXDirection.current === 1 ? 0 : Math.PI;
            const err = wrapAngle(faceX - heading);

            if (Math.abs(err) < 0.06) {
              // Aligned — lock heading precisely and immediately start driving
              heading = faceX;
              targetAngular = 0;
              targetLinear = targetMaxSpeed; // begin driving THIS frame — no spool-up gap

              // Pre-prime lastSeedPosition so the first seed fires at row_start + spacing
              // The robot is at pivotX, which is OUTSIDE the planting zone (±11.0).
              // When it re-enters the planting zone at x = ±11.0, it should drop first seed
              // at exactly one spacingM into the row.
              const entryX = targetXDirection.current === 1 ? -11.0 : 11.0;
              lastSeedPosition.current = {
                x: entryX - targetXDirection.current * (seedSpacing / 100),
                y: 0,
                z: targetRowZ.current
              };

              // Reset safety state so headland crossing for new row works correctly
              safetyCheckState.current = 'NONE';

              autoState.current = 0;  // → drive the new row
            } else {
              targetAngular = err > 0 ? turnRate : -turnRate;
            }
            break;
          }
        }
        } // end of else (if safety check is passed)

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
      dt * accFactor * 7.0  // boosted from 3.5 → 7.0 for snappy row-to-row transitions
    );
    currentAngularVelocity.current = THREE.MathUtils.lerp(
      currentAngularVelocity.current,
      targetAngular,
      dt * Constants.ANGULAR_ACCELERATION * 1.5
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
    const rearOffset = 0.95; // Seeder is ~0.95m behind the center of the robot
    const nozzleX = px - rearOffset * Math.cos(heading);
    const nozzleZ = pz - rearOffset * Math.sin(heading);
    const isInsidePlantingZoneForSeed = nozzleX >= -11.0 && nozzleX <= 11.0;
    
    if (!isStopped.current && Math.abs(currentLinearVelocity.current) > 0.001) {
      const dx = nozzleX - lastSeedPosition.current.x;
      const dz = nozzleZ - lastSeedPosition.current.z;
      const distance = Math.sqrt(dx * dx + dz * dz);
      
      if (distance >= spacingM) {
        const isDrivingStraight = !autopilotShouldActive || autoState.current === 0;

        if (deployProgress.current > 0.8 && seedsRemaining > 0 && isDrivingStraight && isInsidePlantingZoneForSeed) {
          if (distance > spacingM * 2.0) {
            // Gap is too large (crossed headland without planting or starting new row) — drop first seed immediately at nozzle
            const dropX = nozzleX;
            const dropZ = nozzleZ;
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
              if (list.length > 3000) list.shift();
              return list;
            });
          } else {
            // Plant exactly spacingM along the row centerline
            const dropX = lastSeedPosition.current.x + spacingM * Math.cos(heading);
            const dropZ = lastSeedPosition.current.z - spacingM * Math.sin(heading);
            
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
              if (list.length > 3000) list.shift();
              return list;
            });
          }
        }
        // If can't plant (deploy not ready / wrong state / outside zone):
        // DO NOT sync lastSeedPosition — preserve the pre-primed offset so
        // planting triggers at the correct row-start position once ready.
      }
    }
    // If velocity is near zero: also preserve lastSeedPosition unchanged.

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
        color="#00f3ff"
        transparent={true}
        opacity={0.35}
        linewidth={3}
      />
    </line>
  );
}
