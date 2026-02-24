/**
 * Request body validation.
 *
 * Validates the incoming /api/analyze-visit request body and returns
 * the first validation error found, or null if everything is valid.
 */

/**
 * Validates the parsed request body.
 *
 * @param {object} body - The parsed JSON request body
 * @returns {{ valid: true } | { valid: false, error: string }} Validation result
 */
export function validateRequest(body) {
  if (!body || typeof body !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object' };
  }

  // form_data checks
  if (!body.form_data || typeof body.form_data !== 'object') {
    return { valid: false, error: 'form_data is required and must be an object' };
  }

  const fd = body.form_data;

  if (!fd['Select Client Account'] || typeof fd['Select Client Account'] !== 'string' || !fd['Select Client Account'].trim()) {
    return { valid: false, error: 'form_data["Select Client Account"] must be a non-empty string' };
  }

  if (!fd['Service Date']) {
    return { valid: false, error: 'form_data["Service Date"] is required' };
  }

  if (!Array.isArray(fd['Services Performed Today']) || fd['Services Performed Today'].length === 0) {
    return { valid: false, error: 'form_data["Services Performed Today"] must be a non-empty array' };
  }

  if (!Array.isArray(fd['Any Issues or Concerns?']) || fd['Any Issues or Concerns?'].length === 0) {
    return { valid: false, error: 'form_data["Any Issues or Concerns?"] must be a non-empty array' };
  }

  if (!fd['Overall Account Plant Health'] || typeof fd['Overall Account Plant Health'] !== 'string' || !fd['Overall Account Plant Health'].trim()) {
    return { valid: false, error: 'form_data["Overall Account Plant Health"] must be a non-empty string' };
  }

  if (!fd['Is This Account Up To AHP Standards?'] || typeof fd['Is This Account Up To AHP Standards?'] !== 'string' || !fd['Is This Account Up To AHP Standards?'].trim()) {
    return { valid: false, error: 'form_data["Is This Account Up To AHP Standards?"] must be a non-empty string' };
  }

  if (!fd['Service Notes & Details'] || typeof fd['Service Notes & Details'] !== 'string' || !fd['Service Notes & Details'].trim()) {
    return { valid: false, error: 'form_data["Service Notes & Details"] must be a non-empty string' };
  }

  if (!fd['Completed by'] || typeof fd['Completed by'] !== 'string' || !fd['Completed by'].trim()) {
    return { valid: false, error: 'form_data["Completed by"] must be a non-empty string' };
  }

  // client_data: null is allowed (new clients), but if present must be an object
  if (body.client_data !== null && body.client_data !== undefined && typeof body.client_data !== 'object') {
    return { valid: false, error: 'client_data must be an object or null' };
  }

  // recent_visits: must be an array (empty is fine)
  if (!Array.isArray(body.recent_visits)) {
    return { valid: false, error: 'recent_visits must be an array' };
  }

  return { valid: true };
}
