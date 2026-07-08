/**
 * @file commandBus.js
 * @description Command parser and state modifier matching the physical Arduino firmware loop.
 */

window.SeedBot = window.SeedBot || {};

window.SeedBot.CommandBus = (function() {
  const State = window.SeedBot.State;
  const Mappings = window.SeedBot.Mappings;

  /**
   * Main entry point for serial command ingestion
   * @param {string} command - Single character command code
   */
  function send(command) {
    const currentState = State.getState();

    // Guard 1: Verify connection
    if (currentState.connectionState !== 'CONNECTED') {
      State.logSerial('INFO', `Blocked command [${command}]: Bluetooth disconnected.`);
      return false;
    }

    // Guard 2: Weak signal fault simulation (random packet drop)
    if (currentState.faultWeakSignal && Math.random() < 0.25) {
      State.logSerial('INFO', `Packet Drop: Command [${command}] lost in transit due to high RF noise.`);
      return false;
    }

    // Send command byte over simulated serial link
    State.logSerial('TX', command);
    
    // Process command exactly like the Arduino firmware loop
    handleCommand(command);
    return true;
  }

  /**
   * Implements the firmware switch(cmd) structure
   * @param {string} cmd 
   */
  function handleCommand(cmd) {
    const currentState = State.getState();
    
    // Speed command checks (digit character '0'-'9')
    if (cmd >= '0' && cmd <= '9') {
      const step = parseInt(cmd, 10);
      const pwm = Mappings.mapSpeedToPwm(step);
      State.update({ speedStep: step, speedPwm: pwm });
      State.logSerial('RX', `ACK: Speed set to ${step}/9 (PWM: ${pwm})`);
      return;
    }

    // Seed rate command checks (letter character 'a'-'j')
    if (cmd >= 'a' && cmd <= 'j') {
      const interval = Mappings.mapRateToInterval(cmd);
      State.update({ rateChar: cmd, dropIntervalMs: interval });
      State.logSerial('RX', `ACK: Seed rate set to '${cmd}' (Interval: ${interval} ms)`);
      return;
    }

    // Discrete action commands
    switch (cmd) {
      case 'F': // Drive Forward
        State.update({ direction: 'F' });
        State.logSerial('RX', 'ACK: Motors Forward');
        break;

      case 'B': // Drive Backward
        State.update({ direction: 'B' });
        State.logSerial('RX', 'ACK: Motors Reverse');
        break;

      case 'L': // Turn Left (in-place differential rotation)
        State.update({ direction: 'L' });
        State.logSerial('RX', 'ACK: Left Motor Reverse, Right Motor Forward');
        break;

      case 'R': // Turn Right (in-place differential rotation)
        State.update({ direction: 'R' });
        State.logSerial('RX', 'ACK: Left Motor Forward, Right Motor Reverse');
        break;

      case 'S': // Stop motors
        State.update({ direction: 'S' });
        State.logSerial('RX', 'ACK: Motors Halted');
        break;

      case 'O': // Start Sowing
        if (currentState.isSowing) {
          State.logSerial('RX', 'ERR: Sowing loop is already active (idempotent guard)');
        } else {
          State.update({ isSowing: true });
          State.logSerial('RX', 'ACK: Servo gate timer started');
        }
        break;

      case 'X': // Stop Sowing
        if (!currentState.isSowing) {
          State.logSerial('RX', 'ERR: Sowing loop is already idle (idempotent guard)');
        } else {
          State.update({ isSowing: false });
          State.logSerial('RX', 'ACK: Servo gate timer stopped');
        }
        break;

      default:
        State.logSerial('RX', `ERR: Unknown Command [${cmd}]`);
        break;
    }
  }

  /**
   * Triggers connection lifecycle sequence
   * @param {Object} device - Simulated device info
   * @param {boolean} forceFailure - Force a pairing failure path
   */
  function connectDevice(device, forceFailure = false) {
    State.update({ connectionState: 'SCANNING', connectedDevice: null });
    State.logSerial('INFO', `Scanning for SPP device matching UUID: 00001101-0000-1000-8000-00805F9B34FB...`);

    setTimeout(() => {
      if (State.getState().connectionState !== 'SCANNING') return; // Cancelled
      State.update({ connectionState: 'PAIRING' });
      State.logSerial('INFO', `Establishing SPP serial link with ${device.name} (${device.address})...`);

      setTimeout(() => {
        if (State.getState().connectionState !== 'PAIRING') return; // Cancelled
        
        if (forceFailure) {
          State.update({ connectionState: 'FAILED' });
          State.logSerial('INFO', `Link negotiation with ${device.name} failed: Device unreachable.`);
          setTimeout(() => {
            if (State.getState().connectionState === 'FAILED') {
              State.update({ connectionState: 'DISCONNECTED' });
            }
          }, 1500);
        } else {
          State.update({ connectionState: 'CONNECTED', connectedDevice: device });
          State.logSerial('INFO', `Serial connection established successfully.`);
        }
      }, 1200);
    }, 1500);
  }

  /**
   * Terminate active link, ensuring safety halts
   */
  function disconnectDevice() {
    const currentState = State.getState();
    State.logSerial('INFO', `Closing Bluetooth socket...`);
    
    // Safety behavior: firmware drops physical outputs if connection is severed
    State.update({
      connectionState: 'DISCONNECTED',
      connectedDevice: null,
      direction: 'S',
      isSowing: false
    });
    State.logSerial('INFO', `Bluetooth disconnected. Safety shutdown engaged: Motors and Sowing stopped.`);
  }

  /**
   * Emergency Stop - highest priority halt
   */
  function emergencyStop() {
    State.logSerial('INFO', `EMERGENCY STOP ENGAGED: Halting hardware.`);
    State.update({
      direction: 'S',
      isSowing: false
    });
    State.logSerial('RX', `ACK: Emergency stop completed.`);
  }

  return {
    send,
    connectDevice,
    disconnectDevice,
    emergencyStop
  };
})();
