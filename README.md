# AHP Operations Brain API

A Vercel serverless API that acts as the intelligent operations brain for Atlanta Houseplants. After each service visit, Make.com sends the form data + account context to this API. Claude analyzes the visit and returns a structured JSON action plan — tasks, alerts, client emails, and procurement items — which Make.com then executes.

---

## Architecture

```
Make.com → Google Sheets lookups → POST /api/analyze-visit → Claude → action plan JSON → Make.com executes
```

---

## Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/analyze-visit` | Analyze a service visit, return action plan |
| `GET`  | `/api/health` | Health check |

**Authentication:** All requests to `/api/analyze-visit` require `x-api-key: <AHP_API_KEY>` header.

---

## Run Locally

```bash
npm install
npx vercel dev
```

The dev server starts on `http://localhost:3000`.

Run tests in a second terminal:

```bash
# Test all fixtures
node test/test-analyze.js

# Test a specific fixture
node test/test-analyze.js routine-visit
node test/test-analyze.js poor-health
```

---

## Deploy to Vercel

### Option A — Vercel Dashboard (recommended first time)

1. Push this repo to GitHub
2. Go to [vercel.com/new](https://vercel.com/new) and import `ahp-operations-api`
3. No build settings needed — serverless functions are auto-detected
4. Add environment variables (see below) before deploying
5. Click **Deploy**

### Option B — CLI

```bash
npx vercel login
npx vercel --prod
```

---

## Environment Variables

Set these in Vercel dashboard under **Project → Settings → Environment Variables**:

| Variable | Value |
|----------|-------|
| `ANTHROPIC_API_KEY` | Your Anthropic API key (`sk-ant-...`) |
| `AHP_API_KEY` | Random secret string (Make.com sends this) |
| `CLAUDE_MODEL` | `claude-sonnet-4-5-20250929` |
| `CLAUDE_MAX_TOKENS` | `2000` |

Copy `.env.example` to `.env` for local development and fill in real values.

---

## Make.com Integration

Configure the HTTP module in Make.com:

```
Method: POST
URL: https://ahp-operations-api.vercel.app/api/analyze-visit
Headers:
  Content-Type: application/json
  x-api-key: {{AHP_API_KEY}}
Body:
  {
    "form_data": {{service_form_webhook_payload}},
    "client_data": {{sheets_client_lookup_result}},
    "recent_visits": {{sheets_recent_visits_result}}
  }
```

The response `action_plan` object contains `tasks`, `alerts`, `client_email`, `procurement`, `flags`, and `crm_updates` for downstream modules.

---

## Project Structure

```
ahp-operations-api/
├── .env.example                # Env var template
├── .gitignore
├── package.json
├── vercel.json                 # Serverless function config
├── README.md
├── api/
│   ├── analyze-visit.js        # POST /api/analyze-visit
│   └── health.js               # GET /api/health
├── src/
│   ├── prompts/
│   │   └── analyze-visit.js    # System prompt + user prompt builder
│   ├── lib/
│   │   ├── claude.js           # Anthropic SDK wrapper with retry logic
│   │   ├── auth.js             # x-api-key validation
│   │   └── validate.js         # Request body validation
│   └── utils/
│       └── duration.js         # HH:MM time difference calculator
└── test/
    ├── test-analyze.js         # Test runner script
    └── fixtures/               # Sample request payloads for each scenario
        ├── routine-visit.json
        ├── issues-visit.json
        ├── standards-fail.json
        ├── poor-health.json
        ├── replacements-needed.json
        └── new-client.json
```

---

## Iterate on the Prompt

The AI logic lives entirely in `src/prompts/analyze-visit.js`. To change when tasks are created, what emails say, or how procurement is parsed — edit that file and redeploy. No other files need to change.

---

## Generate an AHP_API_KEY

```bash
node -e "console.log('ahp_' + require('crypto').randomBytes(20).toString('hex'))"
```
