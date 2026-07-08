/**
 * @file constants.js
 * @description Named constants and physical hardware specs governing SeedBot.
 */

export default {
  // Classic Bluetooth SPP parameters
  UUID_SPP: '00001101-0000-1000-8000-00805f9b34fb',

  // Hardware firmware default values (Sensible mid-range settings)
  SPEED_STEP_DEFAULT: 5,         // step 5/9
  SPEED_PWM_DEFAULT: 153,        // maps to PWM 153
  RATE_CHAR_DEFAULT: 'e',        // step 'e'/'j'
  RATE_INTERVAL_DEFAULT_MS: 1022, // maps to 1022 ms interval

  // Physical measurements and speeds
  WHEEL_RADIUS: 0.32,             // 32cm in scale
  WHEEL_CIRCUMFERENCE: 2.01,      // meters
  MAX_SPEED_M_S: 0.22,            // maximum physical speed
  
  // Boundary limits (in meters)
  FIELD_BOUNDS: 15.0,

  // Autopilot return parameters
  OVERRIDE_GRACE_PERIOD_MS: 2500, // wait 2.5s before autopilot resumes
  AUTOPILOT_SPEED: 0.14,          // autonomous cruising speed (m/s)
  STEERING_GAIN: 3.5,             // P-gain for autonomous heading alignment

  // Momentum Kinematics values
  ACCELERATION: 2.8,              // m/s^2 linear velocity ramp
  DECELERATION: 4.0,              // m/s^2 linear velocity brake
  ANGULAR_ACCELERATION: 5.5,      // rad/s^2 rotational velocity ramp
  WORLD_UNITS_PER_PWM: 0.0055     // converts PWM byte (0-255) to real 3D velocity (m/s)
};
