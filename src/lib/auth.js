/**
 * API key authentication.
 *
 * Make.com sends the AHP_API_KEY in the x-api-key request header.
 * This module validates it against the environment variable.
 */

/**
 * Returns true if the request carries a valid API key.
 *
 * @param {object} req - Vercel/Node IncomingMessage
 * @returns {boolean}
 */
export function isAuthorized(req) {
  const provided = req.headers['x-api-key'];
  const expected = process.env.AHP_API_KEY;

  // If no key is configured, block all requests
  if (!expected) return false;

  return provided === expected;
}
