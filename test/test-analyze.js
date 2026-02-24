/**
 * AHP Operations API — Local Test Runner
 *
 * Tests each fixture against the running API and prints results.
 *
 * Usage:
 *   # Start the dev server first:
 *   npx vercel dev
 *
 *   # Then in another terminal:
 *   node test/test-analyze.js [fixture-name]
 *
 *   # Run all fixtures:
 *   node test/test-analyze.js
 *
 *   # Run a specific fixture:
 *   node test/test-analyze.js routine-visit
 *   node test/test-analyze.js poor-health
 *
 * Environment:
 *   The test reads AHP_API_KEY from .env automatically.
 *   API_BASE_URL defaults to http://localhost:3000
 */

import { readFileSync } from 'fs';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// ─── Config ───────────────────────────────────────────────────────────────────

// Load .env manually (no dotenv dependency)
function loadEnv() {
  try {
    const envPath = resolve(__dirname, '../.env');
    const contents = readFileSync(envPath, 'utf8');
    for (const line of contents.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const [key, ...rest] = trimmed.split('=');
      if (key && rest.length) {
        process.env[key.trim()] = rest.join('=').trim();
      }
    }
  } catch {
    // .env not found — use existing env
  }
}

loadEnv();

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';
const API_KEY = process.env.AHP_API_KEY || '';

const FIXTURES = [
  'routine-visit',
  'issues-visit',
  'standards-fail',
  'poor-health',
  'replacements-needed',
  'new-client',
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function loadFixture(name) {
  const path = resolve(__dirname, `fixtures/${name}.json`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

async function testHealth() {
  console.log('\n─── Health Check ──────────────────────────────────────');
  const res = await fetch(`${BASE_URL}/api/health`);
  const data = await res.json();
  console.log(`Status: ${res.status}`);
  console.log(JSON.stringify(data, null, 2));
  return res.status === 200;
}

async function testAuthRejection() {
  console.log('\n─── Auth Rejection (wrong key) ─────────────────────────');
  const fixture = loadFixture('routine-visit');
  const res = await fetch(`${BASE_URL}/api/analyze-visit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': 'wrong-key-12345',
    },
    body: JSON.stringify(fixture),
  });
  const data = await res.json();
  console.log(`Status: ${res.status} (expected 401)`);
  console.log(JSON.stringify(data, null, 2));
  return res.status === 401;
}

async function testValidationRejection() {
  console.log('\n─── Validation Rejection (missing form_data) ───────────');
  const res = await fetch(`${BASE_URL}/api/analyze-visit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
    },
    body: JSON.stringify({ recent_visits: [] }),
  });
  const data = await res.json();
  console.log(`Status: ${res.status} (expected 400)`);
  console.log(JSON.stringify(data, null, 2));
  return res.status === 400;
}

async function testFixture(fixtureName) {
  console.log(`\n─── Fixture: ${fixtureName} ${'─'.repeat(Math.max(0, 40 - fixtureName.length))}`);

  const payload = loadFixture(fixtureName);
  const client = payload.form_data['Select Client Account'];
  const isNew = payload.form_data['Is New Client'];
  console.log(`Client: ${client}${isNew ? ' (NEW)' : ''}`);
  console.log(`Health: ${payload.form_data['Overall Account Plant Health']}`);
  console.log(`Standards: ${payload.form_data['Is This Account Up To AHP Standards?']}`);

  const startTime = Date.now();
  const res = await fetch(`${BASE_URL}/api/analyze-visit`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': API_KEY,
    },
    body: JSON.stringify(payload),
  });
  const elapsed = Date.now() - startTime;

  const data = await res.json();
  console.log(`\nResponse: ${res.status} (${elapsed}ms)`);

  if (!data.success) {
    console.error('❌ FAILED:', data.error);
    return false;
  }

  const plan = data.action_plan;

  // Print summary
  console.log('\n📊 Summary:');
  if (plan.crm_updates) {
    console.log(`  Health score: ${plan.crm_updates.account_health_score}`);
    console.log(`  Health trend: ${plan.crm_updates.health_trend}`);
    console.log(`  Services this month: ${plan.crm_updates.services_this_month}`);
    console.log(`  Duration: ${plan.crm_updates.last_service_duration_minutes} min`);
  }

  if (plan.tasks && plan.tasks.length > 0) {
    console.log(`\n📋 Tasks (${plan.tasks.length}):`);
    plan.tasks.forEach((t) => console.log(`  [${t.priority?.toUpperCase()}] ${t.title}`));
  } else {
    console.log('\n📋 Tasks: none');
  }

  if (plan.alerts && plan.alerts.length > 0) {
    console.log(`\n🔔 Alerts (${plan.alerts.length}):`);
    plan.alerts.forEach((a) => console.log(`  [${a.method}] ${a.message}`));
  } else {
    console.log('\n🔔 Alerts: none');
  }

  if (plan.client_email) {
    const e = plan.client_email;
    if (e.send) {
      const wordCount = (e.body || '').split(/\s+/).filter(Boolean).length;
      console.log(`\n📧 Email: SEND`);
      console.log(`  To: ${e.to}`);
      console.log(`  Subject: ${e.subject}`);
      console.log(`  Body word count: ${wordCount}${wordCount > 150 ? ' ⚠️ OVER 150 WORDS' : ''}`);
    } else {
      console.log('\n📧 Email: skip');
    }
  }

  if (plan.procurement && plan.procurement.length > 0) {
    console.log(`\n🛒 Procurement (${plan.procurement.length} items):`);
    plan.procurement.forEach((p) =>
      console.log(`  ${p.qty}x ${p.plant} (${p.size}) — ${p.supplier} — ${p.location}`)
    );
  }

  if (plan.flags) {
    const f = plan.flags;
    const activeFlags = Object.entries(f)
      .filter(([k, v]) => v && v !== false && v !== null && v !== 'stable' && k !== 'health_trend')
      .map(([k, v]) => `${k}=${v}`);
    if (activeFlags.length) {
      console.log(`\n🚩 Flags: ${activeFlags.join(', ')}`);
    }
  }

  if (plan.analysis) {
    console.log(`\n🧠 Analysis: ${plan.analysis}`);
  }

  console.log('\n✅ Success');
  return true;
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`\n${'═'.repeat(55)}`);
  console.log('  AHP Operations API — Test Runner');
  console.log(`  ${BASE_URL}`);
  console.log(`  API Key: ${API_KEY ? API_KEY.slice(0, 8) + '...' : '(not set)'}`);
  console.log(`${'═'.repeat(55)}`);

  const requestedFixture = process.argv[2];

  // Always run infrastructure checks first
  const healthOk = await testHealth();
  if (!healthOk) {
    console.error('\n❌ Health check failed. Is the server running?');
    console.error(`   Try: npx vercel dev\n`);
    process.exit(1);
  }

  await testAuthRejection();
  await testValidationRejection();

  if (!API_KEY || API_KEY.includes('PLACEHOLDER')) {
    console.log('\n⚠️  AHP_API_KEY not set or is placeholder — skipping Claude tests.');
    console.log('   Set your key in .env and re-run to test AI responses.\n');
    return;
  }

  if (!process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_API_KEY === 'your-anthropic-api-key') {
    console.log('\n⚠️  ANTHROPIC_API_KEY not set — skipping Claude tests.');
    console.log('   Set your key in .env and re-run.\n');
    return;
  }

  // Run fixtures
  const fixtureList = requestedFixture ? [requestedFixture] : FIXTURES;
  const results = [];

  for (const name of fixtureList) {
    try {
      const ok = await testFixture(name);
      results.push({ name, ok });
    } catch (err) {
      console.error(`\n❌ ${name}: ${err.message}`);
      results.push({ name, ok: false });
    }
  }

  // Summary
  console.log(`\n${'═'.repeat(55)}`);
  const passed = results.filter((r) => r.ok).length;
  console.log(`\nResults: ${passed}/${results.length} passed`);
  results.forEach((r) => console.log(`  ${r.ok ? '✅' : '❌'} ${r.name}`));
  console.log('');
}

main().catch((err) => {
  console.error('Fatal:', err);
  process.exit(1);
});
