/**
 * @file mappings.js
 * @description Real-world mapping formulas and constants derived from the SeedBot Build Guide.
 */

window.SeedBot = window.SeedBot || {};

window.SeedBot.Mappings = (function() {
  // Constant configuration variables from firmware/physical specs
  const SPEED_PWM_MIN = 25;
  const SPEED_PWM_MAX = 255;
  const RATE_INTERVAL_MIN_MS = 300;
  const RATE_INTERVAL_MAX_MS = 1600;
  
  // Physical measurements
  const WHEEL_RADIUS_CM = 3.2; // Wheel radius in cm
  const WHEEL_CIRCUMFERENCE_CM = 2 * Math.PI * WHEEL_RADIUS_CM; // ~20.1 cm
  const MAX_SPEED_CM_S = 30.0; // Assume max speed (PWM 255) translates bot at 30 cm/s
  
  /**
   * Linear map helper
   */
  function mapRange(val, inMin, inMax, outMin, outMax) {
    if (inMax === inMin) return outMin;
    return outMin + ((val - inMin) * (outMax - outMin)) / (inMax - inMin);
  }

  /**
   * Maps 0-9 discrete speed step to PWM range 25-255
   * @param {number} speedVal - Range 0 to 9
   * @returns {number} PWM value (25 to 255)
   */
  function mapSpeedToPwm(speedVal) {
    const val = Math.max(0, Math.min(9, speedVal));
    return Math.round(mapRange(val, 0, 9, SPEED_PWM_MIN, SPEED_PWM_MAX));
  }

  /**
   * Maps 'a'-'j' or 0-9 seed rate index to drop interval in milliseconds
   * @param {string|number} rateVal - Letter 'a'-'j' or index 0-9
   * @returns {number} Interval in milliseconds (1600 to 300 ms, denser = shorter)
   */
  function mapRateToInterval(rateVal) {
    let index = 0;
    if (typeof rateVal === 'string') {
      index = rateVal.toLowerCase().charCodeAt(0) - 97; // 'a' = 0, 'j' = 9
    } else {
      index = rateVal;
    }
    index = Math.max(0, Math.min(9, index));
    // Denser setting (j / 9) has shorter interval (300ms)
    return Math.round(mapRange(index, 0, 9, RATE_INTERVAL_MAX_MS, RATE_INTERVAL_MIN_MS));
  }

  /**
   * Estimates translation speed (cm/s) based on motor PWM
   * @param {number} pwm - Motor PWM value 0-255
   * @returns {number} Speed in cm/s
   */
  function pwmToSpeedCmS(pwm) {
    if (pwm <= 10) return 0; // dead band
    return mapRange(pwm, SPEED_PWM_MIN, SPEED_PWM_MAX, 3.0, MAX_SPEED_CM_S);
  }

  /**
   * Computes theoretical seed spacing (cm) for forward/backward travel
   * @param {number} pwm - PWM value (25-255)
   * @param {number} intervalMs - Drop interval in ms
   * @returns {number} Spacing in cm
   */
  function calculateTheoreticalSpacing(pwm, intervalMs) {
    const speedCmS = pwmToSpeedCmS(pwm);
    const intervalS = intervalMs / 1000;
    return parseFloat((speedCmS * intervalS).toFixed(1));
  }

  /**
   * Computes sowing rate in seeds per minute
   * @param {number} intervalMs - Drop interval in ms
   * @returns {number} Seeds per minute
   */
  function calculateSowingRate(intervalMs) {
    if (!intervalMs || intervalMs <= 0) return 0;
    return Math.round(60000 / intervalMs);
  }

  return {
    SPEED_PWM_MIN,
    SPEED_PWM_MAX,
    RATE_INTERVAL_MIN_MS,
    RATE_INTERVAL_MAX_MS,
    WHEEL_RADIUS_CM,
    WHEEL_CIRCUMFERENCE_CM,
    MAX_SPEED_CM_S,
    mapSpeedToPwm,
    mapRateToInterval,
    pwmToSpeedCmS,
    calculateTheoreticalSpacing,
    calculateSowingRate
  };
})();
