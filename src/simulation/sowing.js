/**
 * @file sowing.js
 * @description Sowing loop logic, servo gate movements, and seed drop coordinates tracker.
 */

window.SeedBot = window.SeedBot || {};

window.SeedBot.Sowing = (function() {
  const State = window.SeedBot.State;
  const Mappings = window.SeedBot.Mappings;

  const SERVO_OPEN_ANGLE = 70; // Gate rotation angle in degrees
  const SERVO_CYCLE_S = 0.30;   // SG90 cycle time (0.15s open + 0.15s close)
  const SEED_FALL_S = 0.45;    // Fall duration under gravity in seconds
  const HOPPER_LOCAL_OFFSET_X = -0.3; // Hopper nozzle X offset from bot center
  const HOPPER_LOCAL_OFFSET_Y = 0.75; // Hopper nozzle Y height
  
  let seedTimerMs = 0;
  let servoCycleTime = 99; // start in completed state

  /**
   * Run sowing accumulator and animators
   * @param {number} dt - Delta time in seconds
   */
  function tick(dt) {
    const stateSnapshot = State.getState();
    const isConnected = stateSnapshot.connectionState === 'CONNECTED';
    
    // 1. Servo gate rotation timer integration
    if (servoCycleTime < SERVO_CYCLE_S) {
      servoCycleTime += dt;
      let servoAngle = 0;
      
      // Interpolate angle: 0 to 70 (first half), then 70 to 0 (second half)
      const halfCycle = SERVO_CYCLE_S / 2;
      if (servoCycleTime < halfCycle) {
        // Opening: linear ramp up to 70 deg
        const progress = servoCycleTime / halfCycle;
        servoAngle = progress * SERVO_OPEN_ANGLE;
      } else if (servoCycleTime < SERVO_CYCLE_S) {
        // Closing: linear ramp down to 0 deg
        const progress = (servoCycleTime - halfCycle) / halfCycle;
        servoAngle = SERVO_OPEN_ANGLE - (progress * SERVO_OPEN_ANGLE);
      } else {
        servoAngle = 0;
      }
      
      State.update({ servoAngle: parseFloat(servoAngle.toFixed(1)) });
    }

    // 2. Process active sowing loop
    if (isConnected && stateSnapshot.isSowing) {
      seedTimerMs += dt * 1000;
      if (seedTimerMs >= stateSnapshot.dropIntervalMs) {
        seedTimerMs = 0;
        triggerDrop(stateSnapshot);
      }
    } else {
      // Keep timer reset when sowing is off
      seedTimerMs = 0;
    }

    // 3. Physics integration for falling seeds
    updateFallingSeeds(dt);
  }

  /**
   * Spawns a seed at the hopper nozzle world coordinates
   */
  function triggerDrop(stateSnapshot) {
    const { x, z } = stateSnapshot.botPosition;
    const heading = stateSnapshot.botRotation;

    // Translate hopper nozzle offset to world coordinates using heading rotation matrix
    // x_world = x_bot + offset_x * cos(heading)
    // z_world = z_bot - offset_x * sin(heading)
    const spawnX = x + HOPPER_LOCAL_OFFSET_X * Math.cos(heading);
    const spawnZ = z - HOPPER_LOCAL_OFFSET_X * Math.sin(heading);

    // Trigger physical servo animation
    servoCycleTime = 0;

    // Create falling seed object
    const newSeed = {
      id: Date.now() + Math.random(),
      x: spawnX,
      y: HOPPER_LOCAL_OFFSET_Y,
      z: spawnZ,
      t: 0
    };

    const fallingSeeds = [...stateSnapshot.serialLog.length > 0 ? (State.getState().fallingSeeds || []) : []];
    fallingSeeds.push(newSeed);
    
    // Log the drop in the virtual serial log
    State.logSerial('INFO', `Seed drop triggered. Hopper nozzle: (${spawnX.toFixed(2)}, ${spawnZ.toFixed(2)})`);

    State.update({ fallingSeeds });
  }

  /**
   * Integrates gravity drop vector for all active falling seeds
   */
  function updateFallingSeeds(dt) {
    const stateSnapshot = State.getState();
    const fallingSeeds = [...(stateSnapshot.fallingSeeds || [])];
    const groundSeeds = [...(stateSnapshot.groundSeeds || [])];
    let totalSeedsDropped = stateSnapshot.totalSeedsDropped;
    let lastSeedPos = stateSnapshot.lastSeedPosition ? { ...stateSnapshot.lastSeedPosition } : null;
    let currentSpacingCm = stateSnapshot.currentSpacingCm;

    let changed = false;

    for (let i = fallingSeeds.length - 1; i >= 0; i--) {
      const seed = fallingSeeds[i];
      seed.t += dt;
      
      // Progress of fall: 0 to 1
      const progress = Math.min(seed.t / SEED_FALL_S, 1);
      
      // Quadratic gravity curve y = h_start - progress^2 * height
      const startY = HOPPER_LOCAL_OFFSET_Y;
      const endY = 0.03; // resting slightly above the soil plane
      seed.y = startY - (progress * progress) * (startY - endY);

      if (progress >= 1) {
        // Remove from falling list
        fallingSeeds.splice(i, 1);
        
        // Add to ground seeds (planted)
        totalSeedsDropped++;
        
        // Spacing calculations: spatial distance between this drop and last drop
        let spacing = 0;
        if (lastSeedPos) {
          const dist = Math.sqrt(
            Math.pow(seed.x - lastSeedPos.x, 2) +
            Math.pow(seed.z - lastSeedPos.z, 2)
          );
          spacing = parseFloat((dist * 100).toFixed(1)); // convert meters to cm
          currentSpacingCm = spacing;
        } else {
          currentSpacingCm = 0; // First seed has no spacing
        }
        
        lastSeedPos = { x: seed.x, z: seed.z };
        
        // Create ground seed record
        const plantedSeed = {
          id: seed.id,
          x: seed.x,
          z: seed.z,
          spacing: spacing,
          age: 0
        };
        
        groundSeeds.push(plantedSeed);

        // Cap ground seeds list to 150 items to optimize WebGL draw calls
        if (groundSeeds.length > 150) {
          groundSeeds.shift();
        }

        // Trigger flash notification on the dashboard for seed dropped
        triggerUiDropFlash();
        changed = true;
      }
    }

    if (fallingSeeds.length > 0 || changed) {
      State.update({
        fallingSeeds,
        groundSeeds,
        totalSeedsDropped,
        lastSeedPosition: lastSeedPos,
        currentSpacingCm
      });
    }
  }

  /**
   * Dispatches a custom UI flash event when a seed is planted
   */
  function triggerUiDropFlash() {
    const event = new CustomEvent('seed-dropped', {
      detail: { timestamp: Date.now() }
    });
    window.dispatchEvent(event);
  }

  return {
    tick
  };
})();
