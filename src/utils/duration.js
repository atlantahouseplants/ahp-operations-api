/**
 * Duration calculation utilities.
 */

/**
 * Calculates the number of minutes between two HH:MM time strings.
 * Handles midnight crossing (e.g., 23:30 → 00:15 = 45 minutes).
 *
 * @param {string} arrivalTime   - "HH:MM"
 * @param {string} departureTime - "HH:MM"
 * @returns {number|null} Integer minutes, or null if either argument is missing/invalid
 */
export function calculateDurationMinutes(arrivalTime, departureTime) {
  if (!arrivalTime || !departureTime) return null;

  const arrivalParts = arrivalTime.split(':').map(Number);
  const departureParts = departureTime.split(':').map(Number);

  if (arrivalParts.length !== 2 || departureParts.length !== 2) return null;

  const [aH, aM] = arrivalParts;
  const [dH, dM] = departureParts;

  if (isNaN(aH) || isNaN(aM) || isNaN(dH) || isNaN(dM)) return null;

  let minutes = (dH * 60 + dM) - (aH * 60 + aM);
  if (minutes < 0) minutes += 1440; // crossed midnight

  return minutes;
}
