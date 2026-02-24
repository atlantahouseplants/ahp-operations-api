/**
 * Claude API client wrapper.
 *
 * Calls Claude with a system + user prompt, parses the JSON response,
 * and retries once with a stricter prompt if the first parse fails.
 */

import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

const MODEL = process.env.CLAUDE_MODEL || 'claude-sonnet-4-5-20250929';
const MAX_TOKENS = parseInt(process.env.CLAUDE_MAX_TOKENS, 10) || 2000;
const TEMPERATURE = 0.3; // Low temperature = consistent, reliable output

/**
 * Calls Claude with the given system and user prompts.
 * Returns the raw text response from Claude.
 *
 * @param {string} systemPrompt
 * @param {string} userPrompt
 * @returns {Promise<string>} Raw text from Claude
 */
async function callClaude(systemPrompt, userPrompt) {
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_TOKENS,
    temperature: TEMPERATURE,
    system: systemPrompt,
    messages: [{ role: 'user', content: userPrompt }],
  });

  return response.content[0].text;
}

/**
 * Analyzes a service visit by calling Claude and parsing the JSON response.
 * Retries once with a stricter prompt if JSON parsing fails on the first attempt.
 *
 * @param {string} systemPrompt - The system prompt
 * @param {string} userPrompt   - The user prompt with injected visit data
 * @returns {Promise<object>} Parsed action plan object
 * @throws {Error} If Claude fails or JSON parsing fails after retry
 */
export async function analyzeVisit(systemPrompt, userPrompt) {
  // First attempt
  let rawText;
  try {
    rawText = await callClaude(systemPrompt, userPrompt);
  } catch (err) {
    throw new Error(`Claude API error: ${err.message}`);
  }

  // Try to parse the response as JSON
  const parsed = tryParseJSON(rawText);
  if (parsed !== null) {
    return parsed;
  }

  // First parse failed — retry with a stricter prompt that emphasizes JSON-only output
  console.warn('[AHP] First JSON parse failed. Retrying with stricter prompt. Raw:', rawText.slice(0, 200));

  const stricterUserPrompt = userPrompt + '\n\nCRITICAL: Your response must be ONLY the raw JSON object. No markdown code blocks, no backticks, no explanation text. Start your response with { and end with }.';

  let retryRaw;
  try {
    retryRaw = await callClaude(systemPrompt, stricterUserPrompt);
  } catch (err) {
    throw new Error(`Claude API error on retry: ${err.message}`);
  }

  const retryParsed = tryParseJSON(retryRaw);
  if (retryParsed !== null) {
    return retryParsed;
  }

  // Both attempts failed — surface the raw response for debugging
  const parseError = new Error('Failed to parse AI response as JSON after retry');
  parseError.code = 'JSON_PARSE_FAILURE';
  parseError.rawResponse = retryRaw;
  throw parseError;
}

/**
 * Attempts to parse a string as JSON. Strips markdown code fences if present.
 * Returns the parsed object or null if parsing fails.
 *
 * @param {string} text
 * @returns {object|null}
 */
function tryParseJSON(text) {
  if (!text) return null;

  let cleaned = text.trim();

  // Strip markdown code fences (```json ... ``` or ``` ... ```)
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}
