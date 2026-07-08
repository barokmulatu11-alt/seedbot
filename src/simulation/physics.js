/**
 * @file physics.js
 * @description Physics kinematic solver and diagnostic signal generator.
 */

window.SeedBot = window.SeedBot || {};

window.SeedBot.Physics = (function() {
  const State = window.SeedBot.State;
  const Mappings = window.SeedBot.Mappings;

  // Configuration constants
  const BOUNDARY_M = 15; // 15m radius boundary (30x30m box)
  const ROTATION_SPEED_RAD_S = 1.8; // turning speed at max speed (rad/s)
  const PATH_NODE_INTERVAL_M = 0.15; // distance between furrow trail nodes in meters
  const MAX_PATH_NODES = 200; // limit path trail list size
  const TRAIL_LIFETIME_S = 15; // trail duration in seconds

  let lastTrailNodePosition = { x: 0, z: 0 };

  /**
   * Run physics calculations for a single tick
   * @param {number} dt - Clamped delta time in seconds
   */
  function tick(dt) {
    const stateSnapshot = State.getState();
    if (stateSnapshot.connectionState === 'DISCONNECTED') {
      calculateDiagnostics(dt, stateSnapshot);
      return;
    }

    let { x, y, z } = stateSnapshot.botPosition;
    let heading = stateSnapshot.botRotation;
    
    // 1. Calculate diagnostics load first (motor/servo current draw -> voltage sag)
    const diagnostics = calculateDiagnostics(dt, stateSnapshot);
    
    // Apply voltage sag scale to speed if sag is severe
    const speedMultiplier = diagnostics.voltage / 7.8; // Nominal voltage scaling
    
    // 2. Linear and turning speed mapping
    const baseSpeedCmS = Mappings.pwmToSpeedCmS(stateSnapshot.speedPwm);
    const speedMS = (baseSpeedCmS / 100) * speedMultiplier; // convert cm/s to m/s
    const turnRate = ROTATION_SPEED_RAD_S * (stateSnapshot.speedPwm / 255) * speedMultiplier;

    let linearVelocity = 0;
    let angularVelocity = 0;

    switch (stateSnapshot.direction) {
      case 'F':
        linearVelocity = speedMS;
        break;
      case 'B':
        linearVelocity = -speedMS;
        break;
      case 'L':
        angularVelocity = turnRate;
        break;
      case 'R':
        angularVelocity = -turnRate;
        break;
      case 'S':
      default:
        linearVelocity = 0;
        angularVelocity = 0;
        break;
    }

    // Handle stuttering if Low Battery fault is active
    if (stateSnapshot.faultVoltageSag && stateSnapshot.direction !== 'S') {
      // Simulate voltage sag stutters (periodic drop in motor velocity)
      const pulse = Math.sin(Date.now() / 250);
      if (pulse > 0.4) {
        linearVelocity *= 0.2;
        angularVelocity *= 0.2;
      }
    }

    // 3. Integrate position & rotation (heading angle)
    heading += angularVelocity * dt;
    // Keep angle normalized between [0, 2*PI]
    heading = (heading + 2 * Math.PI) % (2 * Math.PI);

    // Forward/Backward heading vectors
    // In Three.js: Bot faces positive X by default, rotates around Y (UP)
    // Left/Right rotation updates heading angle. Movement is along heading vector
    const dx = linearVelocity * Math.cos(heading) * dt;
    const dz = -linearVelocity * Math.sin(heading) * dt; // Z inverted for typical screen/3D coords

    let newX = x + dx;
    let newZ = z + dz;

    // 4. Boundary Box collision constraints
    let hitBoundary = false;
    if (Math.abs(newX) > BOUNDARY_M) {
      newX = Math.sign(newX) * BOUNDARY_M;
      hitBoundary = true;
    }
    if (Math.abs(newZ) > BOUNDARY_M) {
      newZ = Math.sign(newZ) * BOUNDARY_M;
      hitBoundary = true;
    }

    if (hitBoundary && stateSnapshot.direction !== 'S') {
      State.logSerial('INFO', 'Collsion: Soil boundary wall reached.');
    }

    // Update actual movement telemetry
    const actualTranslationSpeed = Math.abs(linearVelocity) * 100; // cm/s

    // 5. Update furrow trail path history
    let pathHistory = [...stateSnapshot.pathHistory];
    
    // Age all existing trail nodes and remove old ones
    pathHistory = pathHistory
      .map(node => ({ ...node, age: node.age + dt }))
      .filter(node => node.age < TRAIL_LIFETIME_S);

    // Check distance from last trail node before placing a new one
    const distFromLastNode = Math.sqrt(
      Math.pow(newX - lastTrailNodePosition.x, 2) + 
      Math.pow(newZ - lastTrailNodePosition.z, 2)
    );

    // Drop new furrow node if we have traveled far enough
    if (distFromLastNode > PATH_NODE_INTERVAL_M && stateSnapshot.direction !== 'S' && Math.abs(linearVelocity) > 0.01) {
      pathHistory.push({
        x: newX,
        z: newZ,
        age: 0
      });
      // Cap number of nodes to ensure performance
      if (pathHistory.length > MAX_PATH_NODES) {
        pathHistory.shift();
      }
      lastTrailNodePosition = { x: newX, z: newZ };
    }

    State.update({
      botPosition: { x: newX, y: y, z: newZ },
      botRotation: heading,
      actualTranslationSpeed,
      pathHistory,
      ...diagnostics
    });
  }

  /**
   * Simulates board electronics (Voltage sag and Current Draw calculations)
   */
  function calculateDiagnostics(dt, stateSnapshot) {
    let baseCurrent = 42; // Idle board current in mA (Arduino + HC-05 module)
    
    // Add current draw for active motors
    if (stateSnapshot.direction === 'F' || stateSnapshot.direction === 'B') {
      // High speed = high current (e.g. 150mA - 420mA range)
      const motorLoad = 120 + (stateSnapshot.speedPwm / 255) * 300;
      baseCurrent += motorLoad;
    } else if (stateSnapshot.direction === 'L' || stateSnapshot.direction === 'R') {
      // Turning in place requires high differential current
      const motorLoad = 160 + (stateSnapshot.speedPwm / 255) * 350;
      baseCurrent += motorLoad;
    }

    // Add current draw for sowing servo
    if (stateSnapshot.isSowing) {
      baseCurrent += 30; // Idle state solver logic board
      // SG90 servo spikes to ~180mA when gate moves
      // We check if servo is actively cycling (we can check servo cycle age in state)
      // For ease, assume periodic current spikes when servo is opening
      const cyclePulse = (Date.now() % stateSnapshot.dropIntervalMs) < 250;
      if (cyclePulse) {
        baseCurrent += 180;
      }
    }

    // Fault 2: Battery low/stutter sag
    let internalResistance = 0.45; // internal resistance in ohms
    if (stateSnapshot.faultVoltageSag) {
      internalResistance = 2.8; // severe internal resistance mimicking damaged Li-ion cell
    }

    // Voltage Ohm's law: V_out = V_cell - I * R_internal
    const batteryPercentageDrain = (dt * 0.001); // slow battery discharge
    const newBatteryPercent = Math.max(5, stateSnapshot.batteryPercentage - batteryPercentageDrain);
    
    const baseVoltage = 6.4 + (newBatteryPercent / 100) * 1.8; // 6.4V cut-off to 8.2V max
    const sag = (baseCurrent / 1000) * internalResistance;
    const finalVoltage = Math.max(4.8, baseVoltage - sag);

    // Temperature drift based on load
    const tempTarget = 25.0 + (baseCurrent / 100);
    const tempSpeed = dt * 0.05;
    const newTemp = stateSnapshot.temperatureC + (tempTarget - stateSnapshot.temperatureC) * tempSpeed;

    return {
      currentDraw: Math.round(baseCurrent),
      voltage: parseFloat(finalVoltage.toFixed(2)),
      batteryPercentage: parseFloat(newBatteryPercent.toFixed(4)),
      temperatureC: parseFloat(newTemp.toFixed(1))
    };
  }

  return {
    BOUNDARY_M,
    tick
  };
})();
