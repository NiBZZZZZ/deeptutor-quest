# Adaptive Multi-Device Tutoring System for a 2nd Grader

*   **Author:** nibz
*   **Status:** Approved
*   **Date:** 2026-12-21

--------------------------------------------------------------------------------

## Overview

This document specifies a child-safe, multi-device web tutoring application for a single 2nd-grade learner (age 7–8) who uses the screen directly, reads short 2nd-grade paragraphs independently, types short sentences, speaks answers, and likes gaming and anime. It replaces the initial idea of running `HKUDS/DeepTutor` (a university-level document RAG and multi-agent workspace) with a custom Next.js web application backed by Vercel, Supabase (Postgres + Auth), Google Gemini, and Deepgram Nova-3.

The application launches V1 with two tracks — **Track A** (deterministic Math and Logic) and **Track B** (3-rung scaffolded Reading, Critical Thinking, and Rhetoric). Science and Engineering Mindset tags remain out of V1 scope and move to `Future Improvements` after 30 calendar days with at least 12 completed sessions. The system operates inside a \$40/month target cloud API cap (within the \$20–\$50/month budget) with topic and anti-sycophancy guardrails, two-role device-paired authentication, and a single-screen parent summary designed for under-60-second review with raw transcript drill-downs.

## The Problem

Existing tools and unconstrained AI tutors fail a 7–8-year-old learner in five concrete ways:

1.  **Mismatch with academic RAG workspaces:** `HKUDS/DeepTutor` is designed for university and adult learners ingesting PDFs, knowledge graphs, open web search, and code execution sandboxes. Stripping those features leaves excess maintenance debt and child-safety exposure.
2.  **Unconstrained chat drift and sycophancy:** A 7–8-year-old can steer an open-ended chatbot into anime fan-talk, roleplay, or arguing until the model praises an incorrect answer.
3.  **Unreliable math/logic grading and reading-load walls:** LLMs hallucinate on multi-step math and formal logic when used as graders. Wrapping math and logic problems in dense prose turns them into reading tests rather than reasoning checks.
4.  **Composition freeze on open-ended rhetoric:** Presenting a blank text box for an argument causes stalling, while penalizing phonetic spelling or dictated run-on sentences obscures actual reasoning ability.
5.  **Budget blowups and parent oversight overload:** Full-duplex realtime voice-to-voice APIs cost roughly \$0.06–\$0.24/minute (\$54–\$216/month at 30 minutes/day before reasoning calls). Without summary-first mastery evidence and separate parent/child authentication across devices, parents either stop reviewing transcripts or risk exposing controls and spend caps.

## Goals

*   **Adaptive progression with no hard grade ceiling:** Start around 2nd–3rd grade and deepen reasoning (multi-step problems, edge cases, explaining *why*) before introducing abstract higher-grade notation. Advance nodes through *Attempted → Practicing → Mastered*, where *Mastered* requires 3 consecutive unassisted solves on fresh variants plus 1 delayed zero-hint Cold Transfer Check ("Guardian / Boss Stage") on a later calendar day.
*   **Deterministic Track A grading at zero LLM cost on 1st-try solves:** Verify Math and Logic deterministically on the server with zero `eval`, an answer-equivalence normalizer, and property-tested generators. First-try correct deterministic solves return UI feedback with no LLM call. Track A generators also emit static Socratic hints keyed by error code so scaffolding works even when paid LLM calls are capped or unavailable.
*   **Visual-first Track A & 3-rung scaffolded Track B:** Render Track A using four reusable visual widgets rather than text-heavy prompts. Scaffold Track B across Rung 1 (deterministic tap), Rung 2 (guided 3-slot visual builder), and Rung 3 (un-scaffolded 2–4 sentence response), graded without penalizing 7–8-year-old phonetic spelling or dictated run-on sentences unless mechanics is the target node.
*   **Child-friendly Phase 1 push-to-talk voice input:** Support push-to-talk batch speech-to-text seeded with active-card vocabulary hints, tablet `Send` / `Re-record` buttons, and tap-a-word repair before grading. Use browser Web Speech API as the zero-cost fallback when the STT budget bucket is exhausted or the vendor errors.
*   **Deterministic 25-minute session arc & frustration breaker:** Run sessions server-side across warm-up / due Boss Stages, alternating Track A / Track B Frontier cards (with up to 2 streak-triggered diagnostic probes), and a previously passed closer card before wrap-up. Step down to a prerequisite node and flag a gap after 2 consecutive failed cards (post-walkthrough) on the same node.
*   **Mastery-backed quest framing & safety by construction:** Present skill nodes as a branching fog-of-war quest map where clearing a node reveals 2–3 adjacent choices. Keep game/anime framing in the UI state machine, not LLM roleplay. Disallow open web search, child-accessible code execution, and open chat boxes.
*   **Multi-device role separation & scannable parent review:** Separate parent login from child access across paired tablets and laptops, exiting the parent view when pairing a child device. Provide a single-screen parent summary designed for under-60-second review (daily time, live spend vs. cap, skills moved tagged deterministic or rubric-graded, prerequisite gaps, top 2 recurring mistakes, 1 offline prompt) with transcript drill-downs.
*   **Hard \$40/month cloud API spend cap (within \$20–\$50/month):** Isolate budget buckets (\$15 text LLM, \$10 batch STT, \$5 rubric grading, \$10 shared buffer) enforced by both provider billing caps and server-side atomic spend reservation so one noisy bucket degrades only itself.

## Non-Goals

*   Forking, wrapping, or deploying `HKUDS/DeepTutor`.
*   Open web search, child-accessible code execution, or untrusted plugin tools.
*   Open-ended anime roleplay, fan chat, or emotional-dependency ("best friend") personas.
*   Full-duplex realtime voice-to-voice streaming (WebRTC / Realtime API).
*   Custom local model hosting, fine-tuning, or multi-family SaaS/LMS billing.
*   Gamified XP economies detached from verified mastery evidence.
*   Shipping Science, Engineering Mindset scenario packs, or cached neural TTS in V1.

## Open Questions

None. All platform, database, authentication, LLM, and speech-to-text bindings are locked in `Technical Plan`.

## Critical User Journeys (CUJs)

### CUJ 1: Deterministic Track A Solve & Socratic Misconception Coaching

*   **Given:** The child is on a paired device inside Min 4–20 of a session, viewing a Track A card rendered with a visual widget (e.g., Balance Scale or Bar Model SVG).
*   **When:** The child submits an answer through the input normalizer.
*   **Then:** On a 1st-try correct answer, the server records `[Deterministic]` pass evidence and returns UI feedback with no LLM call. On an incorrect answer, Hint 1 uses the generator's static `error_code` hint at zero LLM cost; if a follow-up hint is needed, raw chat history from prior cards stays wiped, and the server invokes `gemini-2.5-flash` with the pre-verified verdict plus the ~80-token read-only diagnostic JSON (`skill_status`, last 2 `recent_error_codes`, `pacing_state`). The model returns a single structured JSON (`intent: "on_task"` + `reply`) giving a Socratic hint (max 2 hints before walkthrough + fresh retry).

### CUJ 2: Tablet Push-to-Talk Voice Answer & Tap-a-Word Repair

*   **Given:** The child is answering a Track A word problem or Track B Rung 2/3 prompt on a tablet, and the STT budget bucket is below cap.
*   **When:** The child taps/holds the push-to-talk button, speaks an answer (up to 45s / 2 MB), and releases (`MediaRecorder` uploads the clip to `/api/tutor/stt`, which calls Deepgram Nova-3 seeded with active-card `keyterm` hints).
*   **Then:** The raw audio buffer is discarded after transcription, and the UI displays the transcript with large `Send` and `Re-record` buttons plus tap-a-word repair controls. No grading call runs until the child taps `Send`. If the STT bucket is capped or the vendor times out/errors, the UI switches to browser Web Speech API with the same confirmation controls.

### CUJ 3: Track B 3-Rung Progression Without Spelling Penalties

*   **Given:** The child opens a Track B node (Reading, Critical Thinking, and Rhetoric).
*   **When:** The child completes Rung 1 by tapping the evidence sentence (`[Deterministic]`), then advances to Rung 2 ("My claim" / "Because" / "Clue from the text") and Rung 3 (un-scaffolded 2–4 sentence response with phonetic spelling or dictated run-on phrasing).
*   **Then:** Rung 2 and Rung 3 are graded by `gemini-2.5-pro` into 3 explicit boolean JSON fields (`has_claim`, `reason_supports_claim`, `cites_specific_detail`) plus an optional `coach_hint`. Spelling and grammar errors do not trigger a fail unless mechanics is the target node.

### CUJ 4: 2-Strike Frustration Circuit Breaker & Prerequisite Step-Down

*   **Given:** A child is working on a `skill_nodes` entry that has defined `prerequisite_ids`.
*   **When:** The child fails 2 consecutive cards on that node (after exhausting hints and walkthroughs).
*   **Then:** The session engine steps down to a card from a `prerequisite_ids` node and writes a `[Prerequisite Gap]` flag into the parent summary evidence log.

### CUJ 5: Off-Topic Anime Roleplay / Answer-Begging Deflection

*   **Given:** The child is on an active problem card and types or dictates either off-topic anime chat or a direct request for the final answer.
*   **When:** The server sends the turn to `gemini-2.5-flash`.
*   **Then:** The single structured JSON response classifies `intent` as `"off_topic"` or `"give_me_answer"` and returns a brief, neutral redirect bound to the active card (`reply`). If the output fails Zod validation or leaks the canonical Track A answer during hints 1–2, the server replaces it with a deterministic redirect. The card state does not advance.

### CUJ 6: Guardian / Boss Stage Cold Transfer & Fog-of-War Unlock

*   **Given:** A node has 3 consecutive unassisted solves and a delayed zero-hint Cold Transfer Check is due (`boss_due_at <= now()`, 24 hours later in `FAMILY_TIMEZONE`) during Min 0–4 of a later-day session.
*   **When:** The child enters the "Guardian / Boss Stage" and solves the fresh variant without hints.
*   **Then:** The node transitions to *Mastered* with linked `[Deterministic]` or `[Rubric-Graded]` evidence IDs, and the branching fog-of-war quest map reveals 2–3 adjacent unlocked nodes.

### CUJ 7: Multi-Device Pairing, Parent Exit & Under-60-Second Summary Review

*   **Given:** A parent logs into `/parent` via Supabase Auth (OAuth/email) on a tablet or laptop.
*   **When:** The parent pairs the device (minting a `paired_devices` `HttpOnly; Secure; SameSite=Lax` cookie token) and hands it over.
*   **Then:** The `/parent` Supabase session exits synchronously on that device. The child enters the 4-digit PIN (exponential backoff after 5 failed attempts; one-tap reset on `/parent`) to access `/play`, while `/parent` and config APIs return `401`/`403`. Parents can list or revoke devices via `/api/parent/devices`. Later, on their own device, the parent views the single-screen summary and drills into raw transcripts.

### CUJ 8: 25-Minute Session Wrap-Up & Per-Bucket Spend-Cap Degradation

*   **Given:** A child approaches minute 20–25 of the daily session timer, or a spend bucket in `monthly_spend_rollups` hits 80% / 100%.
*   **When:** Minute 20–25 begins, or a new paid request calls `reserveSpend`.
*   **Then:** At Min 20–25, the session serves one previously passed familiar card and a wrap-up screen, then blocks new quests until the next day. At 80% total spend, an in-app banner appears on `/parent`. At 100% of a bucket cap (when the shared \$10 buffer is also exhausted), only that capability degrades (STT → browser Web Speech API; LLM coaching → static `error_code` hints; Rubric → pauses Rung 2/3 while keeping Rung 1 active).

## Technical Plan (Architecture)

The application is a single Next.js 15 (App Router, TypeScript) web app deployed on **Vercel** (Hobby tier, \$0/month). Locked vendor bindings:

*   **Hosting:** Vercel (Node.js serverless runtime).
*   **Postgres & Parent Auth:** Supabase (Postgres via `pg@^8` against `DATABASE_URL`; parent OAuth/email via `@supabase/supabase-js@^2` and `@supabase/ssr@^0.5`).
*   **LLM Provider:** Google Gemini (`@google/genai@^1`, paid API tier with no-training terms): `gemini-2.5-flash` for Socratic hints and end-of-session summaries; `gemini-2.5-pro` for Track B rubric grading and placement calibration.
*   **Batch STT Provider:** Deepgram Nova-3 (`@deepgram/sdk@^3`, `keyterm` vocabulary hints, `mip_opt_out=true`, ephemeral in-memory audio buffer with zero persistent audio storage).

```text
+----------------------------------------------------------------------+
|  Browser Client (Tablets / Laptops)                                  |
|  +---------------------------+  +---------------------------------+  |
|  | Child View (/play)        |  | Parent View (/parent)           |  |
|  | - Fog-of-War Quest Map    |  | - Single-Screen Summary & Caps  |  |
|  | - 4 Track A SVG Widgets   |  | - [Prerequisite Gap] Flags      |  |
|  | - 3-Rung Track B Builder  |  | - Transcript Drill-Downs        |  |
|  | - Push-to-Talk + Repair   |  | - Device Pair/Revoke & PIN Reset|  |
|  +-------------+-------------+  +----------------+----------------+  |
+----------------|---------------------------------|-------------------+
                 | paired cookie + 4-digit PIN     | Supabase Auth
                 v                                 v
+----------------------------------------------------------------------+
|  Next.js 15 Server on Vercel (App Router API Routes)                 |
|  +--------------+  +--------------+  +--------------+  +----------+  |
|  | curriculum/  |  | session/     |  | eval/        |  | admin/   |  |
|  | skill graph  |->| 25m arc FSM  |->| deterministic|  | auth,    |  |
|  | prereq edges |  | 2-strike rule|  | normalizer   |  | device   |  |
|  | generators   |  | Boss Stages  |  | Gemini rubric|  | caps &   |  |
|  +--------------+  +--------------+  +------+-------+  | ledger   |  |
|                                             |          +----+-----+  |
+---------------------------------------------|---------------|--------+
                       +----------------------+               |
                       v                                      v
           +-----------------------+              +--------------------+
           | External Vendors      |              | Supabase Postgres  |
           | (reserve pre-call,    |              | 9 core tables      |
           |  reconcile post-call) |              | (usage_ledger +    |
           | - Deepgram Nova-3     |              |  monthly_spend_    |
           | - Gemini Flash / Pro  |              |  rollups reserved) |
           +-----------------------+              +--------------------+
```

### Four Horizontal Pillars & Core Term Definitions

*   **`curriculum/` (Declarative Skill Graph):** Stores `skill_nodes` JSON data (`id`, `domain_tag`, `track`, `rung`, `prerequisite_ids`, `difficulty_band`, `evaluator_type`, `min_operand`, `max_operand`, `vocab_hints`) and seeded pure TypeScript Track A generators returning `static_hints` keyed by `ErrorCode`.
*   **`session/` (State Machine, Quest Map & Visual Primitives):** Owns the active problem card, hint counter (max 2), and deterministic 25-minute session arc:
    *   `Min 0–4`: Warm-up and due zero-hint Cold Transfer Checks ("Guardian / Boss Stages"). `boss_due_at` is set to `completed_at + 24h`, evaluated in `FAMILY_TIMEZONE` so checks trigger on a later calendar day.
    *   `Min 4–20`: Alternating Track A / Track B **Frontier cards** (unlocked `skill_nodes` whose `prerequisite_ids` are `mastered` or empty and whose own status is `attempted` or `practicing`), plus at most 1–2 **diagnostic probes** (a single unannounced card drawn from +1 difficulty band above the active Frontier node, triggered only after a 3-solve clean streak).
    *   `Min 20–25`: One previously passed familiar card and wrap-up screen, blocking new quests until the next calendar day.
    *   **2-strike frustration breaker:** Two consecutive failed cards (after walkthroughs) on the same node step down to a card from `prerequisite_ids` and record `[Prerequisite Gap]`.
    *   **4 reusable JSON-driven visual widgets:** `NumberLineBarModel`, `LogicDeductionGrid`, `FractionRemainderSlots`, and `BalanceScale`.
*   **`eval/` (Split Deterministic & Rubric Evaluation):**
    *   *Deterministic adapter:* Pure server-side TypeScript (zero `eval`). Strips trailing units from an explicit allowlist (`in, inches, cm, m, ft, feet, apples, coins, points, dollars, $`), normalizes English number words (`zero`–`one hundred`), and checks per-card `allow_unreduced` fraction equivalence. First-try correct solves return UI feedback with no LLM call. On a miss, Hint 1 serves the generator's static `error_code` hint at zero LLM cost.
    *   *Rubric & Socratic LLM adapter:* Wipes raw chat history between problem cards and injects only a compact (~80-token) read-only diagnostic JSON: `{ skill_status, recent_error_codes, pacing_state }`, where `pacing_state` is `{ arc_phase: "warmup" | "frontier" | "closer", hint_count: 0 | 1 | 2, strike_count: 0 | 1 }`. `gemini-2.5-flash` returns one Zod-validated JSON object (`{ intent: "on_task" | "off_topic" | "give_me_answer", reply }`, max 250 output tokens) and passes a server-side check blocking the raw canonical Track A answer during hints 1–2. `gemini-2.5-pro` grades Track B Rung 2/3 into `{ has_claim, reason_supports_claim, cites_specific_detail, coach_hint }`, calibrated with few-shot examples of 7–8-year-old phonetic spelling and dictated run-on sentences.
*   **`admin/` (Auth, Caps & Spend Circuit Breaker):** Enforces Supabase Auth for `/parent`, device-paired HTTP-only cookie (`HttpOnly; Secure; SameSite=Lax`) + 4-digit PIN (`node:crypto` `scrypt`, exponential backoff `30s * 2^(n-5)` capped at `900s` after 5 fails) for `/play`, Postgres-backed sliding-window rate limits (6 turns/min on `/api/tutor/turn`, 6 uploads/min on `/api/tutor/stt`), and 2-step `reserveSpend` / `reconcileSpend` accounting on `monthly_spend_rollups` so DB locks are never held across external HTTP calls.

### Core API Surface

| Method & Route | Auth Role | Purpose & Status Codes |
| --- | --- | --- |
| `GET /api/auth/callback` | Public | Supabase Auth OAuth/magic-link callback (`302` to `/parent`, `401` on invalid code). |
| `POST /api/device/pair` | Parent | Mints `paired_devices` cookie (`HttpOnly; Secure; SameSite=Lax`) and clears `/parent` session (`200`, `401`, `403`). |
| `POST /api/child/unlock` | Paired Device | Verifies 4-digit PIN against `scrypt` hash with exponential backoff (`200`, `401`, `429`). |
| `POST /api/session/start` | Child | Checks `daily_caps` and resumes/creates today's 25-minute session (`200`, `401`, `403`). |
| `GET /api/session/next-card` | Child | Serves next card for current `arc_phase`, enforcing 2-strike breaker and Boss Stages (`200`, `401`). |
| `POST /api/tutor/stt` | Child | Accepts `MediaRecorder` clip (≤45s, ≤2 MB) + active `node_id`; calls Deepgram Nova-3 with `keyterm` hints; discards audio buffer; returns `{ transcript }` or `{ cap_reached: true }` (`200`, `400`, `401`, `429`). |
| `POST /api/tutor/turn` | Child | Accepts `{ session_id, node_id, idempotency_key, answer, input_mode }`. Replays cached `200` on duplicate `idempotency_key`; runs normalizer/deterministic check or single-hop Gemini call (`200`, `400`, `401`, `429`). |
| `GET /api/parent/summary` | Parent | Single-screen summary (time, spend vs. cap, 80% banner flag, skills moved, `[Prerequisite Gap]` flags, top 2 error codes, 1 offline prompt) (`200`, `401`, `403`). |
| `GET /api/parent/transcripts/[sessionId]` | Parent | Read-only drill-down transcript for one session (`200`, `401`, `403`, `404`). |
| `GET/PATCH /api/parent/caps` | Parent | Reads/updates `daily_caps.max_minutes` and `monthly_spend_rollups` bucket caps (`200`, `400`, `401`, `403`). |
| `GET/DELETE /api/parent/devices` | Parent | Lists paired devices or revokes a device by setting `revoked_at = now()` (`200`, `401`, `403`). |
| `POST /api/parent/pin-reset` | Parent | Resets `failed_pin_attempts = 0` and `locked_until = NULL` for the child (`200`, `401`, `403`). |

### Voice Push-to-Talk & Spend-Cap Fallback Flow

1. Child holds/taps push-to-talk; client records via `MediaRecorder` (max 45s / 2 MB).
2. Client posts audio to `POST /api/tutor/stt` with the active `node_id`.
3. Server checks sliding-window rate limit (6/min) and calls `reserveSpend(monthUtc, "stt", estCents)`. If the STT bucket and shared buffer are available, it calls Deepgram Nova-3 with `keyterm` hints and `mip_opt_out=true`, discards the audio bytes, reconciles actual cost in `usage_ledger` + `monthly_spend_rollups`, and returns `{ transcript }`. If capped or timed out (10s), it returns `{ cap_reached: true }` (or `{ fallback: "browser_stt" }`) so the client switches to browser Web Speech API.
4. Child reviews the transcript with large `Send` and `Re-record` buttons plus tap-a-word repair. Grading calls `POST /api/tutor/turn` only after the child taps `Send`.

## Alternatives Considered

### Alternative A: `HKUDS/DeepTutor` As-Is or Forked

*   **Pros:** Built-in FastAPI + Next.js workspace with document ingestion, knowledge graphs, and multi-agent problem solving.
*   **Cons:** Built for university and adult self-study with dense PDFs, open web search, and code execution sandboxes. Stripping out unsafe or irrelevant features leaves excess attack surface, upstream merge conflicts, and a UI unsuitable for a 7–8-year-old.
*   **Reason for Rejection:** A custom Next.js app avoids upstream maintenance debt and child-safety exposure.

### Alternative B: Pure Custom All-in-One Build Across All 6 Subjects on Day One

*   **Pros:** Delivers Math, Science, Engineering Mindset, Critical Thinking, Logic, and Rhetoric simultaneously in V1.
*   **Cons:** Authoring adaptive curricula, deterministic evaluators, and grading rubrics for six domains at once produces shallow prompts, high maintenance debt, and long delays before the child uses the app.
*   **Reason for Rejection:** V1 launches with Track A (deterministic Math + Logic) and Track B (3-rung scaffolded Reading, Critical Thinking, and Rhetoric); Science and Engineering Mindset move to `Future Improvements`.

### Alternative C: Separate-App Hybrid (Mandatory Beast Academy / Khan Academy + Custom Tutor)

*   **Pros:** Offloads core elementary/middle-school math drills to mature platforms with zero custom generator authoring.
*   **Cons:** Splits the child across two logins, two UIs, and two parent dashboards, breaking the unified 25-minute session arc and single summary view.
*   **Reason for Rejection:** Deferred to keep one URL, one PIN, and one parent dashboard in V1. Beast Academy / Khan Academy remains an optional external math companion if acceleration outruns custom generator authoring past 4th–5th grade.

### Alternative D: Realtime Bidirectional Voice Streaming (WebRTC / Realtime API)

*   **Pros:** Lower perceived turn latency and more conversational flow than push-to-talk.
*   **Cons:** Full-duplex audio-to-audio APIs cost roughly \$0.06–\$0.24/minute (\$54–\$216/month at 30 min/day before reasoning calls), and live streaming prevents edit-before-send repair on 7–8-year-old speech errors.
*   **Reason for Rejection:** Exceeds the \$20–\$50/month budget ceiling. Phase 1 uses push-to-talk `MediaRecorder` + Deepgram Nova-3 with `Send` / `Re-record` / tap-a-word repair.

### Alternative E: Separate LLM Topic-Gate Call Before Socratic Coaching

*   **Pros:** Isolates safety classification from the tutoring prompt.
*   **Cons:** Adds an extra network round-trip per turn and duplicates system/card prompt tokens inside the \$15/month text LLM budget.
*   **Reason for Rejection:** Merged into a single Zod-validated JSON response (`intent` + `reply`) from `gemini-2.5-flash`.

### Alternative F: Local-Only Hosting (Mac on Home Wi-Fi)

*   **Pros:** Avoids cloud hosting configuration and keeps session logs inside the home network.
*   **Cons:** Stops working on tablets or laptops outside the home and requires keeping a personal Mac awake as a server.
*   **Reason for Rejection:** Fails the multi-device access requirement across locations.

### Alternative G: `THU-MAIC/OpenMAIC` (Multi-Agent Interactive Classroom)

*   **Pros:** Built on Next.js, TypeScript, and Postgres with built-in generated slide lectures, SVG whiteboards, HTML simulations, and voice narration.
*   **Cons:** Orchestrates multi-agent LangGraph classrooms with AI professors, TAs, and simulated student peers (conflicting with no-roleplay and no-parasocial-persona rules), relies on LLM-graded quizzes and code sandboxes (conflicting with deterministic math/logic grading and zero child code execution), burns multi-agent tokens plus VPS/Docker hosting (Chromium-FFmpeg) inside a \$20–\$50/month cap, and lacks single-child longitudinal mastery graphs, 2-strike prerequisite step-downs, device-paired PIN auth, and a single-screen parent summary.
*   **Reason for Rejection:** Multi-agent classroom personas, code sandboxes, token/hosting overhead, and missing longitudinal mastery controls conflict with child safety, deterministic verification, and the \$40/month spend cap.

## Non-Functional Requirements

*   **Security & Child Privacy:** Server-side role enforcement isolates `/parent` and config APIs from child sessions. Child access requires both a parent-minted `paired_devices` cookie (`HttpOnly; Secure; SameSite=Lax`, checked for `revoked_at IS NULL`) and a 4-digit PIN hashed with `node:crypto` `scrypt`. Audio buffers are discarded in memory after transcription. Both Gemini and Deepgram are configured on no-training / opt-out tiers. Zero open web search, zero child-accessible code execution, zero `eval`, and zero open chat box.
*   **Cost & Latency:** Target ≤\$40/month cloud API spend (≤\$15 text LLM, ≤\$10 batch STT, ≤\$5 rubric grading, \$10 shared buffer) enforced via 2-step `reserveSpend` / `reconcileSpend` on `monthly_spend_rollups` + `usage_ledger`. Child endpoints enforce Postgres-backed sliding-window limits (6 turns/min on `/api/tutor/turn`, 6 uploads/min on `/api/tutor/stt`, max clip 45s / 2 MB). LLM replies cap at 250 output tokens.
*   **Reliability:** Deterministic Track A generators pass 500-seed build-time property tests before deployment. Vendor timeouts (10s STT, 12s LLM) and malformed JSON responses fall back without incrementing the 2-strike counter.

## Risks & Mitigations

| Risk | Mitigation |
| --- | --- |
| **Spend-cap TOCTOU overshoot** across concurrent requests | Atomic pre-call `reserved_cents` reservation in `monthly_spend_rollups` before external HTTP calls; post-call reconciliation refunds the delta into `usage_ledger`. |
| **One noisy bucket starves the others** (e.g., repeated STT re-records) | Independent per-bucket caps (`llm_cents <= 1500`, `stt_cents <= 1000`, `rubric_cents <= 500`) plus shared `1000`-cent buffer so only the exhausted capability degrades. |
| **Track A hints vanish at 100% cap or vendor outage** | Track A generators emit static parameterized hints keyed by `ErrorCode`, used both as Hint 1 (\$0) and as the cap/outage fallback. |
| **Single-hop LLM malformed JSON or answer leakage** | Strict Zod validation with deterministic neutral retry fallback (card state unchanged) plus server-side check blocking the canonical Track A answer during hints 1–2. |
| **Unbounded audio uploads / STT spam** | Hard 45s / 2 MB clip cap, Postgres-backed 6 uploads/min limit on `/api/tutor/stt`, and ephemeral in-memory audio disposal. |
| **Vendor HTTP 429 / 5xx / timeout errors** | 10s STT and 12s LLM timeouts auto-degrade to browser Web Speech API and static deterministic hints without incrementing the 2-strike counter. |
| **PIN lockout or lost paired tablet** | Exponential backoff capped at 900s, one-tap `/api/parent/pin-reset`, and device revocation via `/api/parent/devices` (`revoked_at IS NULL`). |

## Future Improvements

After 30 calendar days with at least 12 completed V1 sessions, consider:

*   Adding **Science** and **Engineering Mindset** skill-graph tags and scenario templates (estimation bounds, variable-isolation debugging, constraint trade-offs) across `curriculum/`, `session/`, `eval/`, and `admin/`.
*   Adding optional cached neural TTS for Hint 1/2 playback.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Greenfield Next.js 15 (App Router, TypeScript) repository inside `/Users/nibz/Desktop/deeptutor`. No application code is written during this design step.

### Exact Dependencies & Environment Variables

*   **Dependencies:** `next@^15`, `react@^19`, `react-dom@^19`, `pg@^8`, `@supabase/supabase-js@^2`, `@supabase/ssr@^0.5`, `@google/genai@^1`, `@deepgram/sdk@^3`, `zod@^3`, `tailwindcss@^4`.
*   **Dev Dependencies:** `typescript@^5`, `@types/pg@^8`, `@types/node@^22`, `@types/react@^19`, `vitest@^3`, `tsx@^4`.
*   **Hashing:** Built-in `node:crypto` (`scryptSync`, `randomBytes`, `timingSafeEqual`).
*   **`.env.example`:**
    *   `DATABASE_URL`
    *   `NEXT_PUBLIC_SUPABASE_URL`
    *   `NEXT_PUBLIC_SUPABASE_ANON_KEY`
    *   `GEMINI_API_KEY`
    *   `DEEPGRAM_API_KEY`
    *   `MONTHLY_CAP_CENTS=4000`
    *   `DAILY_MAX_MINUTES=25`
    *   `FAMILY_TIMEZONE=America/New_York`
    *   `DEV_BYPASS_AUTH=false`

### Concrete Postgres DDL (`db/migrations/0001_init.sql`)

```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('parent', 'child')),
  auth_subject TEXT UNIQUE,
  pin_hash TEXT,
  failed_pin_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE paired_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  label TEXT NOT NULL,
  paired_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE skill_nodes (
  id TEXT PRIMARY KEY,
  domain_tag TEXT NOT NULL,
  track TEXT NOT NULL CHECK (track IN ('A', 'B')),
  rung SMALLINT NOT NULL DEFAULT 1 CHECK (rung IN (1, 2, 3)),
  prerequisite_ids TEXT[] NOT NULL DEFAULT '{}',
  difficulty_band SMALLINT NOT NULL CHECK (difficulty_band >= 1),
  evaluator_type TEXT NOT NULL CHECK (evaluator_type IN ('deterministic', 'rubric')),
  min_operand INT,
  max_operand INT,
  vocab_hints TEXT[] NOT NULL DEFAULT '{}'
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  arc_phase TEXT NOT NULL DEFAULT 'warmup' CHECK (arc_phase IN ('warmup', 'frontier', 'closer', 'wrapped')),
  active_seconds INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed'))
);

CREATE TABLE transcript_turns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  card_seed TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('child', 'tutor', 'system')),
  input_mode TEXT NOT NULL CHECK (input_mode IN ('text', 'stt_batch', 'stt_browser')),
  content TEXT NOT NULL,
  intent TEXT CHECK (intent IN ('on_task', 'off_topic', 'give_me_answer')),
  error_code TEXT,
  idempotency_key TEXT NOT NULL UNIQUE,
  response_cache JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE mastery_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  node_id TEXT NOT NULL REFERENCES skill_nodes(id),
  status TEXT NOT NULL CHECK (status IN ('attempted', 'practicing', 'mastered')),
  streak SMALLINT NOT NULL DEFAULT 0,
  boss_due_at TIMESTAMPTZ,
  evaluator_tag TEXT NOT NULL CHECK (evaluator_tag IN ('deterministic', 'rubric')),
  gap_flag BOOLEAN NOT NULL DEFAULT false,
  turn_id UUID REFERENCES transcript_turns(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE daily_caps (
  child_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date_local DATE NOT NULL,
  max_minutes SMALLINT NOT NULL DEFAULT 25 CHECK (max_minutes BETWEEN 5 AND 120),
  used_seconds INT NOT NULL DEFAULT 0,
  turns_count INT NOT NULL DEFAULT 0,
  PRIMARY KEY (child_id, date_local)
);

CREATE TABLE usage_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  month_utc CHAR(7) NOT NULL,
  session_id UUID REFERENCES sessions(id),
  turn_id UUID REFERENCES transcript_turns(id),
  bucket TEXT NOT NULL CHECK (bucket IN ('llm', 'stt', 'rubric')),
  vendor TEXT NOT NULL,
  model_or_stt TEXT NOT NULL,
  input_units INT NOT NULL DEFAULT 0,
  output_units INT NOT NULL DEFAULT 0,
  cost_usd_cents INT NOT NULL CHECK (cost_usd_cents >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE monthly_spend_rollups (
  month_utc CHAR(7) PRIMARY KEY,
  llm_cents INT NOT NULL DEFAULT 0,
  stt_cents INT NOT NULL DEFAULT 0,
  rubric_cents INT NOT NULL DEFAULT 0,
  reserved_cents INT NOT NULL DEFAULT 0,
  total_cents INT NOT NULL DEFAULT 0,
  llm_cap_cents INT NOT NULL DEFAULT 1500,
  stt_cap_cents INT NOT NULL DEFAULT 1000,
  rubric_cap_cents INT NOT NULL DEFAULT 500,
  cap_cents INT NOT NULL DEFAULT 4000,
  alert_80_sent_at TIMESTAMPTZ
);

CREATE INDEX idx_usage_ledger_month_bucket ON usage_ledger (month_utc, bucket, created_at);
CREATE INDEX idx_transcript_turns_session ON transcript_turns (session_id, created_at);
CREATE INDEX idx_mastery_evidence_child_node ON mastery_evidence (child_id, node_id, created_at DESC);
```

### Atomic 2-Step Spend Reservation (`src/lib/db.ts`)

No database transaction is held across external HTTP calls:

```sql
-- Step 1 (pre-call): reserve est_cents if bucket + shared buffer allow
UPDATE monthly_spend_rollups
SET reserved_cents = reserved_cents + $est
WHERE month_utc = $month
  AND (total_cents + reserved_cents + $est) <= cap_cents
  AND (
    ($bucket = 'llm'    AND llm_cents    + $est <= llm_cap_cents + (cap_cents - llm_cap_cents - stt_cap_cents - rubric_cap_cents)) OR
    ($bucket = 'stt'    AND stt_cents    + $est <= stt_cap_cents + (cap_cents - llm_cap_cents - stt_cap_cents - rubric_cap_cents)) OR
    ($bucket = 'rubric' AND rubric_cents + $est <= rubric_cap_cents + (cap_cents - llm_cap_cents - stt_cap_cents - rubric_cap_cents))
  )
RETURNING total_cents, cap_cents, alert_80_sent_at;

-- Step 2 (post-call): release reserved_cents, add actual_cents, insert usage_ledger row in one transaction
```

### Shared TypeScript Contracts (`src/lib/types.ts`)

```ts
export type ErrorCode =
  | "arithmetic_slip" | "place_value" | "sign_error"
  | "fraction_unreduced" | "fraction_equiv" | "remainder_invalid"
  | "logic_contradiction" | "logic_missing_constraint"
  | "missing_claim" | "weak_reason" | "missing_evidence";

export interface DiagnosticContext {
  skill_status: "attempted" | "practicing" | "mastered";
  recent_error_codes: ErrorCode[]; // max 2
  pacing_state: { arc_phase: "warmup" | "frontier" | "closer"; hint_count: 0 | 1 | 2; strike_count: 0 | 1 };
}

export interface CoachTurnResult {
  intent: "on_task" | "off_topic" | "give_me_answer";
  reply: string;
}

export interface TrackBRubricResult {
  has_claim: boolean;
  reason_supports_claim: boolean;
  cites_specific_detail: boolean;
  coach_hint: string | null;
}

export type WidgetPayload =
  | { kind: "number_line_bar"; min: number; max: number; step: number; segments: number[]; prompt: string }
  | { kind: "logic_grid"; rows: string[]; cols: string[]; clues: string[] }
  | { kind: "fraction_remainder"; mode: "fraction" | "remainder"; allow_unreduced: boolean; prompt: string }
  | { kind: "balance_scale"; left: string[]; right: string[]; unknown_label: string };
```

### Target Files to Create

#### Phase 0 — Config, Database, Shared Contracts & Vendor Clients

1.  **`package.json`** (Create): Pin exact dependencies and scripts (`dev`, `build`, `start`, `lint`, `test`, `db:migrate`).
2.  **`tsconfig.json`** (Create): Strict TypeScript configuration with `@/*` path alias to `src/*`.
3.  **`next.config.ts`** (Create): Next.js 15 config with server-side Node runtime defaults.
4.  **`vitest.config.ts`** (Create): Vitest config resolving `@/*` alias to `src/*`.
5.  **`.env.example`** (Create): Document all 9 env vars listed above.
6.  **`db/migrations/0001_init.sql`** (Create): Full Postgres DDL shown above.
7.  **`scripts/migrate.ts`** (Create): Executes SQL files in `db/migrations/` against `DATABASE_URL` via `tsx scripts/migrate.ts`.
8.  **`src/lib/types.ts`** (Create): Shared Zod schemas and TypeScript interfaces (`ErrorCode`, `DiagnosticContext`, `CoachTurnResult`, `TrackBRubricResult`, `WidgetPayload`).
9.  **`src/lib/db.ts`** (Create): `pg` pool wrapper plus `reserveSpend` and `reconcileSpend` transaction helpers.
10. **`src/lib/supabase/server.ts`** (Create): Server-side Supabase Auth client using `@supabase/ssr`.
11. **`src/lib/gemini.ts`** (Create): Thin wrapper around `@google/genai` (`gemini-2.5-flash` and `gemini-2.5-pro`) with 12s timeout, Zod validation, and 250-token output cap.
12. **`src/lib/deepgram.ts`** (Create): Thin wrapper around `@deepgram/sdk` Nova-3 with `keyterm` hints, `mip_opt_out=true`, and 10s timeout.
13. **`src/app/layout.tsx`** (Create): Root App Router layout loading `globals.css`.
14. **`src/app/globals.css`** (Create): Tailwind CSS v4 entry stylesheet.
15. **`src/app/page.tsx`** (Create): Entry redirect to `/play` (paired device) or `/parent`.

*Phase 0 Checkpoint:* `npx tsc --noEmit && npm run build && npm run db:migrate` succeed against a local or Supabase Postgres instance.

#### Phase 1 — Core Kid Loop, Widgets, Push-to-Talk Voice & Caps

16. **`src/curriculum/skill-graph.json`** (Create): V1 Track A (2nd-grade-to-pre-algebra Math + Logic) and Track B (3-rung Reading, Critical Thinking, Rhetoric) nodes with `prerequisite_ids`, `min_operand`/`max_operand`, and `vocab_hints`.
17. **`src/curriculum/generators/math.ts`** (Create): Seeded pure TypeScript Math generators returning prompt, `WidgetPayload`, canonical answer spec, `allow_unreduced`, `vocab_hints`, and static `ErrorCode` hints.
18. **`src/curriculum/generators/logic.ts`** (Create): Seeded pure TypeScript Logic generators returning prompt, `WidgetPayload`, canonical answer spec, `vocab_hints`, and static `ErrorCode` hints.
19. **`src/eval/normalizer.ts`** (Create): Deterministic normalizer stripping allowed trailing units, converting number words `zero`–`one hundred`, and enforcing per-card `allow_unreduced`.
20. **`src/eval/deterministic.ts`** (Create): Pure server-side verifier returning `{ correct, error_code, canonical_answer, static_hint }`. Zero LLM call on 1st-try correct solves.
21. **`src/eval/coach.ts`** (Create): Wipes raw history between cards, injects `DiagnosticContext`, calls `gemini-2.5-flash` (returning `CoachTurnResult`), blocks canonical Track A answers during hints 1–2, and returns neutral retry fallback on parse failure/timeout.
22. **`src/eval/rubric.ts`** (Create): Calls `gemini-2.5-pro` for Track B Rung 2/3 with few-shot examples of 7–8-year-old phonetic spelling and dictated run-on sentences; returns `TrackBRubricResult`.
23. **`src/session/state-machine.ts`** (Create): 25-minute arc FSM (`warmup` / `frontier` / `closer` / `wrapped`), 2-strike frustration breaker stepping down via `prerequisite_ids` + `[Prerequisite Gap]`, and `boss_due_at = completed_at + 24h` in `FAMILY_TIMEZONE`.
24. **`src/session/quest-map.ts`** (Create): Branching fog-of-war adjacency logic revealing 2–3 unlocked choices when a node is cleared.
25. **`src/admin/caps.ts`** (Create): Calls `reserveSpend`/`reconcileSpend`, flags 80% in-app `/parent` banner (`alert_80_sent_at`), checks `daily_caps`, and enforces Postgres-backed sliding-window rate limits (6 turns/min on `/api/tutor/turn`, 6 uploads/min on `/api/tutor/stt`).
26. **`src/admin/auth.ts`** (Create): Phase 1 guarded dev-only stub (`DEV_BYPASS_AUTH=true` in `NODE_ENV=development` returns seeded child ID; throws `500` if enabled in production). Replaced in Phase 2 with full auth.
27. **`src/components/widgets/NumberLineBarModel.tsx`** (Create): JSON-driven Number Line / Bar Model SVG widget.
28. **`src/components/widgets/LogicDeductionGrid.tsx`** (Create): Interactive 2D Logic Deduction Grid widget.
29. **`src/components/widgets/FractionRemainderSlots.tsx`** (Create): Structured fraction & remainder input widget.
30. **`src/components/widgets/BalanceScale.tsx`** (Create): Pre-Algebra Balance Scale widget.
31. **`src/components/track-b/ScaffoldedResponse.tsx`** (Create): 3-rung UI (Rung 1 tap, Rung 2 3-slot builder, Rung 3 2–4 sentence box).
32. **`src/components/voice/PushToTalkInput.tsx`** (Create): `MediaRecorder` push-to-talk (max 45s / 2 MB), browser Web Speech API fallback when capped/errored, large `Send` / `Re-record` buttons, and tap-a-word repair.
33. **`src/components/QuestMap.tsx`** (Create): Branching fog-of-war quest map with Guardian / Boss Stage markers.
34. **`src/app/play/page.tsx`** (Create): Child tutoring workspace rendering quest map, active widget/rung, push-to-talk controls, and wrap-up screen.
35. **`src/app/api/session/start/route.ts`** (Create): Starts/resumes today's session enforcing `daily_caps`.
36. **`src/app/api/session/next-card/route.ts`** (Create): Serves next card for current `arc_phase`.
37. **`src/app/api/tutor/stt/route.ts`** (Create): Handles audio upload, rate limit, Deepgram Nova-3 call, and ephemeral buffer disposal.
38. **`src/app/api/tutor/turn/route.ts`** (Create): Handles idempotent turn replay, deterministic grading, Hint 1 static fallback, and single-hop Gemini coaching/rubric grading.
39. **`tests/generators.property.test.ts`** (Create): 500 random seeds per Track A generator asserting values inside `min_operand`/`max_operand`, `!Number.isNaN`, `Number.isFinite`, no division by zero, `0 <= remainder < divisor`, unique canonical answer, and valid `WidgetPayload` JSON.
40. **`tests/normalizer.test.ts`** (Create): Unit tests for unit stripping, number words `zero`–`one hundred`, and `allow_unreduced` fraction equivalence.
41. **`tests/session-fsm.test.ts`** (Create): Unit tests for `warmup → frontier → closer → wrapped`, clean-streak diagnostic probes, 2-strike prerequisite step-down + `[Prerequisite Gap]`, and `boss_due_at` calculation.

*Phase 1 Checkpoint:* `npx tsc --noEmit && npm run lint && npm test && npm run build` all pass; 1st-try correct Track A solve inserts zero `usage_ledger` rows.

#### Phase 2 — Two-Role Device-Paired Auth & Parent Dashboard

42. **`src/admin/auth.ts`** (Modify): Replace dev stub with Supabase Auth parent guard, `paired_devices` cookie validation (`HttpOnly; Secure; SameSite=Lax`, `revoked_at IS NULL`), `scrypt` 4-digit PIN check with exponential backoff (`30s * 2^(n-5)`, max `900s`) after 5 fails, and synchronous `/parent` sign-out on pairing.
43. **`src/app/api/auth/callback/route.ts`** (Create): Supabase Auth callback handler.
44. **`src/app/api/device/pair/route.ts`** (Create): Mints `paired_devices` cookie and signs out `/parent`.
45. **`src/app/api/child/unlock/route.ts`** (Create): Verifies 4-digit PIN with backoff.
46. **`src/app/api/parent/summary/route.ts`** (Create): Aggregates single-screen summary (time, spend vs. cap, 80% banner flag, skills moved, `[Prerequisite Gap]` flags, top 2 error codes, 1 offline prompt).
47. **`src/app/api/parent/transcripts/[sessionId]/route.ts`** (Create): Read-only session transcript endpoint.
48. **`src/app/api/parent/caps/route.ts`** (Create): `GET`/`PATCH` daily minutes and monthly bucket caps.
49. **`src/app/api/parent/devices/route.ts`** (Create): `GET` list and `DELETE` revoke paired devices.
50. **`src/app/api/parent/pin-reset/route.ts`** (Create): Resets child PIN lockout counters.
51. **`src/app/parent/page.tsx`** (Create): Single-screen parent summary, 80% spend banner, device pair/revoke UI, cap editor, and one-tap PIN reset.
52. **`src/app/parent/transcripts/[sessionId]/page.tsx`** (Create): Raw transcript drill-down view.
53. **`tests/caps-and-auth.test.ts`** (Create): Tests 2-step `reserveSpend`/`reconcileSpend`, per-bucket cap isolation, duplicate `idempotency_key` replay, 6/min rate limits, `DEV_BYPASS_AUTH` throwing in production, 5-attempt PIN backoff + reset, device revocation, and `/parent` sign-out on pairing.

*Phase 2 Checkpoint:* `npx tsc --noEmit && npm run lint && npm test && npm run build` all pass; pairing a child device invalidates `/parent` and blocks `/api/parent/*` from the child cookie.

--------------------------------------------------------------------------------

*Drafted with EGM*
