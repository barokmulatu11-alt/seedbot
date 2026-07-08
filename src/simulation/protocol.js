/**
 * @file protocol.js
 * @description Translates user actions to serial codes and maps speed/rate steps.
 */

export const COMMANDS = {
  FORWARD: 'F',
  BACKWARD: 'B',
  LEFT: 'L',
  RIGHT: 'R',
  STOP: 'S',
  SOW_START: 'O',
  SOW_STOP: 'X'
};

/**
 * Maps speed steps 0-9 to PWM range 25-255
 */
export function mapSpeedToPwm(step) {
  const s = Math.max(0, Math.min(9, step));
  return Math.round(25 + (s * (255 - 25)) / 9);
}

/**
 * Maps rate letters 'a'-'j' (indices 0-9) to drop intervals 1600ms-300ms
 */
export function mapRateToInterval(char) {
  const code = char.toLowerCase().charCodeAt(0) - 97;
  const index = Math.max(0, Math.min(9, code));
  return Math.round(1600 - (index * (1600 - 300)) / 9);
}

/**
 * Calculates theoretical seed spacing in cm
 */
export function calculateSpacing(pwm, intervalMs) {
  const speedCmS = 3.0 + ((pwm - 25) / 230) * 27.0;
  return parseFloat(((speedCmS * intervalMs) / 1000).toFixed(1));
}

export default {
  COMMANDS,
  mapSpeedToPwm,
  mapRateToInterval,
  calculateSpacing
};
