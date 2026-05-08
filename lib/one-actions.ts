/**
 * One platform — action ID registry.
 *
 * Every passthrough call needs an `x-one-action-id` header that resolves
 * to a specific endpoint in One's catalog. Hardcoding these IDs is
 * intentional and *correct*:
 *
 *   1. The catalog's ranked search (/v1/available-actions/search) is
 *      keyword-fuzzy and occasionally returns the wrong action when
 *      titles are generic ("Search CRM Objects (by Object Type)").
 *      Picking the action by ID at compile time guarantees the right
 *      shape every time.
 *
 *   2. Webhook orchestration must be deterministic — we don't want a
 *      catalog reshuffle to silently change which action closes a deal.
 *
 *   3. Hardcoded IDs are easy to grep, easy to update, easy to audit.
 *      One file, named exports, one place to change.
 *
 * If an ID becomes stale (catalog deprecates, ID rotates), the failing
 * passthrough call will surface a clear 4xx and the fix is one line in
 * this file. To find a new ID: hit
 *   GET /v1/available-actions/search/<platform>?query=<keywords>&knowledgeAgent=true
 * and copy `systemId` from the top result.
 */

export const ONE_ACTIONS = {
  /* ── ElevenLabs ─────────────────────────────────────────────────────── */
  elevenlabs: {
    /** POST /v1/speech-to-text — Scribe transcription. */
    transcribe: "conn_mod_def::GJ2a7_m9-1U::ZJNxF8q6TDS7Q4xRICw3Xg",
    /** POST /text-to-speech/{voiceId}/stream — TTS streaming MP3. */
    ttsStream: "conn_mod_def::GJ2bFbPmWCY::jstVlDcGS6OSYMEokFgKzQ",
  },

  /* ── Stripe ─────────────────────────────────────────────────────────── */
  stripe: {
    /** POST /payment_intents — used by the dev "Real charge" button. */
    createPaymentIntent: "conn_mod_def::GJ7Knc6z3ig::F4_E_KR8RtCKWVIQTz3Ezw",
    /** GET /charges — list charges (rolling revenue / sparkline). */
    listCharges: "conn_mod_def::GJ7Kr4ILxto::NkTwzYCqS7a2-axG_Yro0A",
    /** POST /checkout/sessions — Stripe Checkout (hosted payment page). */
    createCheckoutSession: "conn_mod_def::GJ7Kmpgv6Wk::kQemugA7Q1uAdsyHNqRREQ",
  },

  /* ── HubSpot ────────────────────────────────────────────────────────── */
  hubspot: {
    /** POST /crm/v3/objects/contacts/search — search contacts by criteria. */
    searchContacts: "conn_mod_def::GJ3kSC2Sp7I::L6cYnwOfTUatg0cXeWjCBA",
    /** POST /crm/objects/2026-03/{objectType}/search — generic CRM object
     *  search; we use it for deals (`objectType=deals`). */
    searchObjects: "conn_mod_def::GJ3kVio26RQ::Kvl9Ur-cTQOThzj5wPLqag",
    /** PATCH /crm/objects/2026-03/{objectType}/{objectId} — generic CRM
     *  object update; used to slide a deal to closedwon. */
    updateObject: "conn_mod_def::GJ3kYfnHc98::mH_QN1eqSbeLpdp8YpPkDw",
    /** POST /crm/objects/2026-03/{objectType} — generic CRM object create;
     *  used to open a fresh closedwon deal when no existing deal is
     *  associated with the contact. */
    createObject: "conn_mod_def::GJ3kS-qbn-8::lawuBzz-Te-BkwvJb5UQMg",
  },
} as const;

/**
 * Stripe price IDs the demo Checkout flow uses. Sourced from env so
 * forks can point at their own products without editing source. Price
 * IDs are not secret — they appear in browser-visible Checkout URLs
 * anyway — but env is the right place for per-deploy config.
 *
 * Set in `.env.local`:
 *   STRIPE_PRICE_PRO=price_…
 *   STRIPE_PRICE_STARTER=price_…
 */
export function getStripeDemoPrices(): {
  pro: string | undefined;
  starter: string | undefined;
} {
  return {
    pro: process.env.STRIPE_PRICE_PRO,
    starter: process.env.STRIPE_PRICE_STARTER,
  };
}
