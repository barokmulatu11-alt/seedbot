/**
 * @file state.js
 * @description Centralized state management for the SeedBot Digital Twin.
 */

window.SeedBot = window.SeedBot || {};

window.SeedBot.State = (function() {
  const listeners = [];

  // Default state initialization
  const state = {
    // Bluetooth connection lifecycle state: 'DISCONNECTED', 'SCANNING', 'PAIRING', 'CONNECTED', 'FAILED'
    connectionState: 'DISCONNECTED',
    connectedDevice: null,
    devices: [
      { name: 'HC-05 (SeedBot)', address: '98:D3:31:F4:12:3C', paired: true },
      { name: 'OBDII Engine Link', address: '00:1D:A5:02:C3:DF', paired: false },
      { name: 'BT_Headphones_Pro', address: 'B4:18:D1:6A:88:E2', paired: false },
      { name: 'ESP32-Sowing-Node', address: '24:0A:C4:B8:5F:AA', paired: false }
    ],

    // Hardware parameters
    speedStep: 5,        // 0 to 9 slider value
    speedPwm: 153,       // mapped PWM (25 to 255)
    rateChar: 'e',       // 'a' to 'j'
    dropIntervalMs: 1022, // mapped interval in ms

    // Run-time action triggers
    isSowing: false,
    direction: 'S',      // 'S' (stop), 'F' (forward), 'B' (backward), 'L' (left), 'R' (right)

    // Spatial and physics tracking
    botPosition: { x: 0, y: 0.0, z: 0 }, // position in meters
    botRotation: 0,                       // heading angle in radians
    actualTranslationSpeed: 0,            // actual cm/s
    pathHistory: [],                      // furrow trail: array of {x, z, age}
    groundSeeds: [],                      // list of planted seeds: {x, z, age, spacing}
    totalSeedsDropped: 0,
    lastSeedPosition: null,               // last dropped seed position for spacing measurement
    currentSpacingCm: 0,                  // actual spacing in cm
    
    // Diagnostic monitors (simulating analog inputs/physics)
    baseVoltage: 7.8,    // 2S Li-ion battery nominal voltage
    voltage: 7.8,        // voltage in Volts (exhibits voltage sag under load)
    currentDraw: 45,     // current in mA
    batteryPercentage: 92,
    temperatureC: 28.5,
    lastTickTime: Date.now(),

    // Serial protocol log stream
    serialLog: [], // array of { direction: 'TX'|'RX'|'INFO', message: string, timestamp: number }

    // Fault Injectors
    faultWeakSignal: false,
    faultVoltageSag: false
  };

  /**
   * Subscribe to state changes
   * @param {Function} callback 
   */
  function subscribe(callback) {
    listeners.push(callback);
    // Initial call to align view state
    callback(state);
    return () => {
      const idx = listeners.indexOf(callback);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  }

  /**
   * Notify all subscribers of a change
   */
  function notify() {
    listeners.forEach(cb => cb(state));
  }

  /**
   * Safely update state properties
   * @param {Object} updates 
   */
  function update(updates) {
    let changed = false;
    for (const key in updates) {
      if (state.hasOwnProperty(key) && state[key] !== updates[key]) {
        state[key] = updates[key];
        changed = true;
      }
    }
    if (changed) {
      notify();
    }
  }

  /**
   * Logs a message to the simulated Serial Console
   * @param {string} direction - 'TX' (sent), 'RX' (received), 'INFO' (system message)
   * @param {string} message - command or state explanation
   */
  function logSerial(direction, message) {
    state.serialLog.push({
      direction,
      message,
      timestamp: Date.now()
    });
    // Cap log size at 100 entries to prevent memory leak
    if (state.serialLog.length > 100) {
      state.serialLog.shift();
    }
    notify();
  }

  /**
   * Get a snapshot of the current state
   */
  function getState() {
    // Return a shallow copy of the state object
    return { ...state };
  }

  return {
    subscribe,
    update,
    getState,
    logSerial
  };
})();
