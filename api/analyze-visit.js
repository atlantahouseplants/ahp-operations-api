/**
 * POST /api/analyze-visit
 *
 * The main AHP Operations Brain endpoint.
 *
 * Flow:
 *  1. Handle CORS preflight (OPTIONS)
 *  2. Verify POST method
 *  3. Authenticate via x-api-key header
 *  4. Parse and validate request body
 *  5. Calculate visit duration
 *  6. Build Claude prompts
 *  7. Call Claude and parse JSON response
 *  8. Return { success: true, action_plan }
 */

import { isAuthorized } from '../src/lib/auth.js';
import { validateRequest } from '../src/lib/validate.js';
import { analyzeVisit } from '../src/lib/claude.js';
import { SYSTEM_PROMPT, buildUserPrompt } from '../src/prompts/analyze-visit.js';
import { calculateDurationMinutes } from '../src/utils/duration.js';

// ─── CORS headers ─────────────────────────────────────────────────────────────
// Required for Make.com HTTP module preflight requests.

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-api-key',
};

function setCorsHeaders(res) {
  Object.entries(CORS_HEADERS).forEach(([k, v]) => res.setHeader(k, v));
}

// ─── Handler ──────────────────────────────────────────────────────────────────

export default async function handler(req, res) {
  setCorsHeaders(res);

  // 1. Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  // 2. Verify POST method
  if (req.method !== 'POST') {
    return res.status(405).json({
      success: false,
      error: 'Method not allowed. Use POST.',
      code: 'INVALID_REQUEST',
    });
  }

  // 3. Authenticate
  if (!isAuthorized(req)) {
    return res.status(401).json({
      success: false,
      error: 'Unauthorized',
      code: 'AUTH_ERROR',
    });
  }

  // 4. Parse body (Vercel parses JSON bodies automatically when Content-Type is application/json)
  const body = req.body;

  const validation = validateRequest(body);
  if (!validation.valid) {
    return res.status(400).json({
      success: false,
      error: validation.error,
      code: 'INVALID_REQUEST',
    });
  }

  const { form_data, client_data, recent_visits } = body;

  // 5. Calculate visit duration and inject into form_data for the prompt
  const durationMinutes = calculateDurationMinutes(
    form_data['Arrival Time'],
    form_data['Departure Time']
  );

  // Build an enriched copy of form_data that includes the calculated duration
  const enrichedFormData = {
    ...form_data,
    Duration_Minutes_Calculated: durationMinutes,
  };

  // 6. Build prompts
  const userPrompt = buildUserPrompt(enrichedFormData, client_data ?? null, recent_visits ?? []);

  // 7. Call Claude
  let actionPlan;
  try {
    actionPlan = await analyzeVisit(SYSTEM_PROMPT, userPrompt);
  } catch (err) {
    console.error('[AHP] Claude error:', err.message);

    // JSON parse failure — return raw response for debugging
    if (err.code === 'JSON_PARSE_FAILURE') {
      return res.status(502).json({
        success: false,
        error: 'Failed to parse AI response',
        code: 'AI_ERROR',
        raw_response: err.rawResponse,
      });
    }

    return res.status(502).json({
      success: false,
      error: `AI service error: ${err.message}`,
      code: 'AI_ERROR',
    });
  }

  // 8. Validate top-level response structure
  const requiredKeys = ['crm_updates', 'tasks', 'alerts', 'client_email', 'procurement', 'flags', 'analysis'];
  const missingKeys = requiredKeys.filter((k) => !(k in actionPlan));
  if (missingKeys.length > 0) {
    console.warn('[AHP] Action plan missing keys:', missingKeys, '| Plan:', JSON.stringify(actionPlan).slice(0, 300));
    // Still return it — Make.com can handle partial responses
    // Missing keys are logged for monitoring but don't block the response
  }

  return res.status(200).json({
    success: true,
    action_plan: actionPlan,
  });
}
