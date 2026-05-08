# Revenue OS

Voice-controlled financial-operations dashboard. Stripe pays in, the
agent moves the rest of the stack — HubSpot lifecycle, Gmail draft,
Slack notification, voice reply — every API call routed through One.

Built as an open-source reference for what a "single secret key,
250 platforms" stack looks like in practice.

```
        Stripe webhook            voice query                  voice reply
              │                        │                            ▲
              ▼                        ▼                            │
      /api/webhook/stripe       /api/query (Anthropic)        /api/voice
              │                        │                            │
              ▼                        ▼                            │
              ╔══════════════════════════════╗                      │
              ║   ONE PASSTHROUGH (one key)  ║                      │
              ╚══════════════════════════════╝                      │
        ┌────┬────┬────┬────┬────┐                                  │
        ▼    ▼    ▼    ▼    ▼    ▼                                  │
     Stripe HubSpot Gmail Slack ElevenLabs ───────────────────────►─┘
```

---

## What it does

A Stripe customer pays. The orchestrator runs:

1. **Receive webhook** (signed by One relay)
2. **HubSpot** — search contact by email, set lifecyclestage to `customer`
3. **HubSpot deal** — find their open deal, slide it to `closedwon` (or
   create one). Visible motion on HubSpot's native kanban.
4. **Gmail** — draft a polished onboarding email
5. **Slack** — post a Block Kit summary in `#general`
6. **ElevenLabs** — synthesize a spoken reply, played from the dashboard

In parallel, the dashboard is also a voice agent. Hold ⌥Space, speak any
question ("what's our revenue this week?"), and Anthropic Sonnet 4.5
picks the right Stripe / HubSpot / Slack actions to answer it. Every
tool call goes through One passthrough — no direct third-party SDKs.

---

## Stack

| Layer        | Choice                                        |
|--------------|-----------------------------------------------|
| Framework    | Next.js 16 (App Router, Turbopack)            |
| Language     | TypeScript, React 19                          |
| Storage      | SQLite via `better-sqlite3` (single file)     |
| Server state | TanStack Query                                |
| Styling      | Tailwind 3.4 with semantic CSS-var tokens     |
| Agent        | Vercel AI SDK + `@ai-sdk/anthropic`           |
| Auth widget  | `@withone/auth` (OAuth flows for One)         |
| Voice in     | ElevenLabs Scribe via One passthrough         |
| Voice out    | ElevenLabs TTS streaming via One passthrough  |
| Payments     | Stripe Checkout via One passthrough           |

---

## Prerequisites

- **Node 22+**, **yarn** (the repo uses `yarn`, not npm)
- A **One** account with a project secret key — sign up at
  [withone.ai](https://withone.ai)
- An **Anthropic** API key for the voice agent
- Connected platforms in your One vault (you'll connect them via the
  dashboard's auth widget on first run): **Stripe**, **HubSpot**,
  **Gmail**, **Slack**, **ElevenLabs**
- **ngrok** (or any public-URL tunneller) — needed for two things,
  see the section below
- A test-mode Stripe account with at least two recurring **Products +
  Prices** (used by the "Subscribe to Pro" Checkout flow)

---

## Setup

```bash
git clone <this-repo>
cd revenue-os
yarn
cp .env.example .env.local         # fill in the values below
mkdir -p data                       # SQLite lives at data/revenue-os.db
yarn dev                            # starts on port 4203
```

### Environment variables

```
# Required
ONE_SECRET_KEY=sk_live_…             # Project secret key from withone.ai
NEXT_PUBLIC_ONE_API_URL=https://api.withone.ai
ONE_ACTION_ENVIRONMENT=live          # or "test" for sandbox connections
ANTHROPIC_API_KEY=sk-ant-api03-…     # Used by /api/query (the voice agent)

# Optional
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM            # Rachel — swap for your clone
NEXT_PUBLIC_APP_BASE_URL=http://localhost:4203      # browser-facing (Stripe redirects)
NEXT_PUBLIC_PUBLIC_TUNNEL_URL=https://your-tunnel.ngrok-free.dev   # One's relay delivers here — see below
SLACK_DEFAULT_CHANNEL=#general
```

Open the dashboard. The integration rail walks you through connecting
Stripe → HubSpot → Gmail → Slack → ElevenLabs. The OAuth flows are
hosted by One; we never see the tokens, just the connection key One
returns.

### Stripe products

The "Subscribe to Pro" flow uses two recurring Products from your
Stripe account. Set their price IDs in `.env.local`:

```
STRIPE_PRICE_PRO=price_…       # your "Pro" recurring price id
STRIPE_PRICE_STARTER=price_…   # your "Starter" recurring price id
```

These IDs aren't secrets (they appear in browser-visible Checkout URLs
anyway) but they live in env so forks can point at their own products
without editing source.

---

## ngrok setup — two URL surfaces

The app runs locally on `http://localhost:4203`, but **two flows need a
publicly-reachable URL** to work end-to-end. ngrok (or any tunnel) is
the right answer for local dev.

```
┌──────────────────────────────────────────────────────────────────────┐
│  Surface 1 — Stripe webhook → One relay → /api/webhook/stripe        │
│  ──────────────────────────────────────────────────────────────────  │
│  Stripe fires events to One's relay endpoint. The relay forwards     │
│  each event to a `url` action you configure. That URL must be        │
│  reachable from One's cloud — localhost won't work.                  │
│                                                                       │
│  Configured ONCE via the One dashboard's relay settings (or via      │
│  the Subscribe-events modal in our left rail, which calls            │
│  /api/setup/relay).                                                  │
└──────────────────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────────────────┐
│  Surface 2 — Stripe Checkout success_url + cancel_url                │
│  ──────────────────────────────────────────────────────────────────  │
│  When the user finishes paying on Stripe's hosted page, Stripe       │
│  redirects them back to your `success_url`. The user's browser is    │
│  on localhost during dev, so the redirect target should also be      │
│  localhost — otherwise Stripe bounces them to ngrok and they lose    │
│  the live dashboard they were watching.                              │
│                                                                       │
│  Read at request time from `NEXT_PUBLIC_APP_BASE_URL`.               │
└──────────────────────────────────────────────────────────────────────┘
```

The two surfaces resolve to **two different env vars** because in dev
they point at different places:

| Surface                              | Env var                          | Dev value                              |
|--------------------------------------|----------------------------------|----------------------------------------|
| One's relay → /api/webhook/stripe     | `NEXT_PUBLIC_PUBLIC_TUNNEL_URL`  | `https://abc123.ngrok-free.dev`        |
| Stripe Checkout success/cancel       | `NEXT_PUBLIC_APP_BASE_URL`       | `http://localhost:4203`                |

In prod they're typically the same value (the deployed origin).

```bash
# 1. Start ngrok pointing at the dev server
ngrok http 4203

# 2. Copy the https URL it prints, e.g.
#    https://abc123.ngrok-free.dev

# 3. Set in .env.local
NEXT_PUBLIC_APP_BASE_URL=http://localhost:4203
NEXT_PUBLIC_PUBLIC_TUNNEL_URL=https://abc123.ngrok-free.dev

# 4. Restart `yarn dev` so the new env is picked up

# 5. Update the One relay's `url` action to point at the same tunnel +
#    /api/webhook/stripe — either via your One dashboard, or by re-
#    activating the relay (the Subscribe-events modal does this for you)
```

If ngrok dies mid-session the URL changes — repeat steps 2-5. A static
ngrok domain (paid tier) avoids this.

---

## Demo flow

Open the dashboard, connect all five integrations (the auth widget
walks you through each in ~10 seconds), and:

1. **Click "Subscribe to Pro"** in the top-right header.
2. Same-tab redirect to a real Stripe-hosted Checkout page. Email is
   pre-filled with one of your HubSpot lead/opportunity contacts (the
   backend picks at random via `lib/demo-contacts.ts`).
3. Type test card `4242 4242 4242 4242`, any future expiry, any CVC.
4. Submit. Stripe processes; you bounce back to the dashboard.
5. Within ~3-5 seconds, the **real Stripe webhook** arrives via One's
   relay → ngrok → `/api/webhook/stripe`. A new mission card animates
   into the right rail with seven steps:
   ```
   ✓ Received webhook event
   ✓ Looking up customer in HubSpot     — found contact
   ✓ Updating customer to Paid stage    — lifecyclestage → customer
   ✓ Closing deal in HubSpot            — dealstage → closedwon
   ✓ Drafting onboarding email          — Gmail draft saved
   ✓ Notifying team in Slack            — posted to #general
   ✓ Synthesizing voice reply           — ready to play
   ```
6. The voice reply auto-plays through the dashboard's audio.

In parallel, **hold ⌥Space and ask** the agent anything ("how many
charges this week?"). The Anthropic agent picks Stripe `/charges`,
calls it via passthrough, summarizes the result, and speaks it back.

---

## Project structure

```
revenue-os/
├── app/                          Next.js App Router
│   ├── api/
│   │   ├── checkout/             POST → creates Stripe Checkout session
│   │   ├── connections/          GET / persist / DELETE
│   │   ├── missions/             GET list + GET by id
│   │   ├── query/                POST → Anthropic agent + 4 tools
│   │   ├── transcribe/           POST → ElevenLabs Scribe
│   │   ├── voice/                GET stream → ElevenLabs TTS
│   │   ├── vitals/               GET → MRR + pipeline (live, cached 30s)
│   │   ├── webhook/stripe/       POST → Stripe relay endpoint
│   │   └── dev/                  Mock-event escape hatches (dev only)
│   ├── globals.css               Design tokens (CSS vars, semantic)
│   └── page.tsx
├── components/
│   ├── dashboard/                Stateless dashboard pieces
│   └── ui/                       Reusable primitives + ElevenLabs UI
├── controlled-components/        Business logic wrappers
├── controlled-modals/            Modals + dialogs
├── endpoints/                    Axios wrappers — only `api.*` calls
├── hooks/
│   ├── connections/              CRUD: list / persist / disconnect
│   ├── missions/                 useMissions polling
│   ├── voice/                    Recorder, STT, query, TTS
│   ├── webhooks/                 Relay setup + event-types catalog
│   ├── ux/                       UX wrappers (toast, tracking, …)
│   └── agent-state/              Lifecycle derivation
├── lib/
│   ├── db/                       SQLite client + per-feature CRUD
│   │   ├── client.ts
│   │   ├── connection.ts
│   │   ├── relay.ts
│   │   ├── mission.ts
│   │   └── index.ts              Barrel export
│   ├── orchestrators/            Stripe webhook step runners +
│   │   ├── extract.ts            field extractors
│   │   ├── messages.ts           email/Slack/summary composers
│   │   └── steps.ts              per-platform step runners
│   ├── orchestrate-stripe-event.ts  Pure flow control
│   ├── one-api.ts                Server-side One passthrough wrapper
│   ├── one-actions.ts            🔒 ALL action IDs live here
│   ├── demo-contacts.ts          Picks HubSpot contacts via passthrough
│   ├── vitals-pull.ts            MRR / pipeline aggregation, cached 30s
│   └── humanize-step.ts
└── types/                        All shared types live here
    ├── db.ts                     SQLite row + DTO shapes
    ├── connections.ts
    ├── missions.ts
    └── …
```

### Architectural rules

- **Every external call goes through One.** No direct `fetch` to
  Stripe / HubSpot / Slack / Gmail / ElevenLabs anywhere outside
  `lib/one-api.ts`. Anthropic uses the Vercel AI SDK directly — that's
  the only exception, and the SDK is itself just a typed wrapper.
- **Action IDs live in `lib/one-actions.ts`.** Anywhere you need
  `conn_mod_def::…`, import from there. If you find a literal in
  another file, it's a bug.
- **Files cap at 500 LOC.** Split into focused modules when they grow.
  Vendored ElevenLabs UI primitives (`components/ui/orb.tsx`,
  `bar-visualizer.tsx`) are exempt because they ship as-is upstream.
- **Types live in `types/`.** Backend-shaped types in
  `types/<feature>.ts`, UI-only in `types/<feature>-ui.ts`.
- **No hardcoded customer/PII data.** The demo populates from HubSpot
  via `lib/demo-contacts.ts` at runtime.
- **Semantic colors only.** Use `bg-card`, `text-foreground`, etc. —
  never `bg-[#ffffff]` or raw `hsl(…)`. Tokens defined in
  `app/globals.css`.

### Component pattern

```
Page  →  Controlled Component  →  UI Component
              │
              ├─ hooks/<feature>/   (TanStack Query around endpoints)
              ├─ hooks/ux/<feature>/ (mutations with toasts/tracking)
              └─ endpoints/<feature>.ts (axios wrappers)
```

UI components are pure presentation; controlled wrappers handle state,
mutations, and modals.

---

## What's hardcoded (and why)

The repo ships with three categories of hardcoded data — all in
`lib/one-actions.ts` — which we've judged necessary tradeoffs:

| Hardcoded                              | Why                                |
|----------------------------------------|------------------------------------|
| One action IDs (~9 of them)            | Catalog ranked-search is keyword-fuzzy; a stable ID per action is more reliable than re-resolving on every call. Easy to grep, easy to update. |
| Stripe price IDs (Pro + Starter)       | Test-mode-only IDs. Replace with your own when forking. |
| ngrok URL (in `.env.local`, not source) | Demo infra — shifts every restart. |

Everything else — customer names, emails, deal data, mission text — is
dynamic. The repo carries no PII.

---

## Routes reference

```
GET    /                            Dashboard
GET    /api/connections             List connections
POST   /api/connections/persist     Save connection from auth widget
DELETE /api/connections/[platform]  Disconnect (One vault + local)
GET    /api/missions                List recent missions
GET    /api/missions/[id]           Single mission detail
POST   /api/checkout                Open Stripe Checkout session
POST   /api/transcribe              Audio blob → text (ElevenLabs)
GET    /api/voice?text=…            Stream TTS audio (ElevenLabs)
POST   /api/query                   Voice/text query → agent run
GET    /api/vitals                  MRR + today + pipeline numbers
POST   /api/webhook/stripe          Real Stripe webhook receiver
GET    /api/relays                  List active relay subscriptions
POST   /api/setup/relay             Create + activate Stripe relay
GET    /api/setup/status            Setup wizard state probe
GET    /api/webhooks/event-types    Catalog of subscribable events
POST   /api/dev/fire-mock-stripe    [dev] in-memory mock event
```

---

## Contributing

PRs welcome. Three soft rules:

1. New code paths must use One passthrough, not direct vendor SDKs.
2. New types live in `types/`, not inline in `.tsx`.
3. New action IDs go in `lib/one-actions.ts`.

---

## License

MIT.
