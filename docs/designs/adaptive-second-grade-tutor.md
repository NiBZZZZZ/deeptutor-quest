# Adaptive Multi-Device Tutoring System for a 2nd Grader

* **Author:** Community
* **Date:** 2026-12-21

## Overview

This brief defines a child-safe, multi-device web tutoring system for a 2nd grader (age 7–8) who uses the screen directly, reads and types reasonably well, can speak answers, and likes gaming and anime. The system departs from `HKUDS/DeepTutor` (a university-level document RAG and multi-agent workspace) to avoid unnecessary complexity and child-safety exposure.

The system adaptively assesses the child's real skill level starting around 2nd grade with no hard grade-level ceiling, deepening reasoning across math, logic, reading comprehension, critical thinking, and rhetoric first, then expanding to science and engineering mindset (systems thinking, hypothesis-test-revise debugging, estimation, trade-offs) after 30 days of consistent use. It operates inside a \$40/month target cap (within the \$20–\$50/month budget) with strict topic and anti-sycophancy guardrails, two-role device-paired authentication, and a summary-first parent dashboard backed by full transcripts, mastery evidence, daily time caps, and a hard monthly spend cap.

## Analysis

### Reviewer Completion Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-codebase-details` | completed |
| `egm-zoom-out` | completed |
| `egm-comprehension` | completed |
| `egm-implementation-readiness` | completed |
| `egm-structural` | completed |
| `egm-inventive-catalyst` | completed |

### Deduplicated Findings Across All 7 Lenses

1. **Scope Explosion Across 6+ Domains (Blocker)**
   Building separate pipelines for math, science, engineering mindset, critical thinking, logic, rhetoric, and reading comprehension multiplies prompts, UI widgets, mastery schemas, and grading logic. Without concrete definitions, "engineering mindset," "rhetoric," and "no hard grade ceiling" collapse into subjective LLM chat that either overshoots the child or praises weak answers.
   *Resolution:* Organize the system around **4 horizontal pillars** (`curriculum/` declarative skill graph with `prerequisite_ids`, `session/` state machine, 4 reusable JSON-driven visual widgets, and thin quest-map skin, `eval/` split deterministic vs. rubric-based adapters plus input normalizer, `admin/` parent oversight and caps), with subjects modeled as tags rather than separate codebases. Launch V1 with two tracks (Track A: Math + Logic, Track B: 3-rung scaffolded Reading + Rhetoric/Expression) and add Science and Engineering Mindset after 30 days of real usage.

2. **Realtime Voice + Uncapped LLM Loops Blow the \$20–\$50/mo Budget (Blocker)**
   Full-duplex realtime voice-to-voice APIs cost roughly \$0.06–\$0.24/minute (30 min/day for 30 days = \$54–\$216/month before reasoning models, retries, or background grading). Provider dashboards alone also do not stop runaway loops mid-request.
   *Resolution:* Forbid realtime audio-to-audio APIs. Use push-to-talk voice input via `MediaRecorder` + low-cost batch STT (e.g., Deepgram Nova-3 or Whisper using active-card vocabulary hints) in Phase 1, with browser Web Speech API as the zero-cost fallback when the monthly spend cap trips. Replace raw cursor editing with child-friendly tablet controls (large `Send` and `Re-record` buttons plus tap-a-word repair). Skip LLM calls completely on 1st-try correct `[Deterministic]` solves (\$0 instant UI feedback), route 85–90% of remaining turns to low-cost models, and enforce both a provider-side billing cap and an atomic server-side `usage_ledger` + `monthly_spend_rollups` circuit breaker.

3. **Prompt-Only Safety Fails Against Anime/Game Drift and Sycophancy (Blocker)**
   A 7–8-year-old who reads and types well will quickly steer open-ended chat into anime fan-talk, roleplay, or arguing with the tutor until it caves. Putting curriculum state, answer grading, safety filtering, and tutoring dialogue in one freeform prompt creates silent drift and false mastery.
   *Resolution:* Decouple state from dialogue. A deterministic server-side state machine owns the active problem card, allowed topic, hint limit (max 2), and exit condition. Wipe raw chat history between problem cards and inject only a compact (~80-token) read-only server diagnostic JSON (`skill_status`, last 2 `recent_error_codes`, `pacing_state`). Merge topic classification and Socratic coaching into a **single structured JSON response** (`intent: "on_task" | "off_topic" | "give_me_answer"` + `reply`) to avoid duplicate prompt tokens and extra latency. Keep game/anime framing in the UI skin (fog-of-war quest map, Boss Stages), not LLM roleplay.

4. **Multi-Device Auth and Daily Time Cap Boundaries (Blocker)**
   Shared logins or long-lived cookies let a child open the parent dashboard, inspect transcripts, or raise time/spend limits. Abruptly cutting off a 7–8-year-old mid-question causes avoidable frustration.
   *Resolution:* Separate Parent login (OAuth/email) from Child access: require a parent-minted `paired_devices` HTTP-only cryptographic cookie token alongside a 4-digit PIN (exponential backoff after 5 failed attempts), and immediately exit the `/parent` session when pairing a child device. Track daily minutes server-side using a deterministic 25-minute session arc with a high-success closer card and wrap-up buffer.

5. **Undefined Mastery Evidence and Parent Overload (Major)**
   Rejecting XP without defining mastery leaves parents staring at raw chat logs they will not read daily.
   *Resolution:* Use a concrete ladder (*Attempted → Practicing → Mastered*) tagged `[Deterministic]` or `[Rubric-Graded]`, with a 2-strike frustration breaker that steps down to a prerequisite check and flags `[Prerequisite Gap]`. Lead the parent dashboard with a <60-second summary with full transcripts behind drill-downs.

6. **Child UX Friction: Reading Load, Composition Freeze, and Voice Errors (Major)**
   Dense quest lore or text-only math/logic problems above 2nd grade turn Track A into a reading test; un-scaffolded writing causes composition freeze; long upfront diagnostics feel like an exam; and raw STT mangles 7–8-year-old speech.
   *Resolution:* Use 4 reusable JSON-driven visual widgets for Track A, a 3-rung scaffold for Track B, short quest framing (1–2 sentence mission brief), interleaved diagnostic probes on clean streaks, and tablet-friendly `Send` / `Re-record` / tap-a-word repair controls for voice transcripts.

### Inventive Contradictions & TRIZ Resolutions

* **"No hard grade ceiling" vs. "deterministic verification & zero untrusted code execution"**
  *Resolution (Segmentation + Extraction + Inversion):* Separate problem generation/verification from tutoring dialogue. Server-side parameterized generator/solver functions produce and verify math, logic, and estimation problems with zero `eval` or child code execution, backed by a deterministic answer-equivalence normalizer and 500-seed property tests per generator. The LLM receives the verdict as a read-only fact and acts only as a Socratic coach around that pre-verified truth.
  *Secondary trade-off:* Requires upfront effort to author parameterized templates, property tests, and structured rubrics.
* **"Game/anime quest engagement" vs. "strict topic lock & no parasocial roleplay"**
  *Resolution (Extraction + Intermediary):* Move the game/anime layer out of the LLM prompt into a deterministic UI state machine (branching fog-of-war quest map, adjacent node choices, and "Guardian / Boss Stages" for zero-hint cold transfer checks). Return a single structured JSON response (`intent` + `reply`) from the tutor model to classify and deflect off-topic fan chat in one hop without duplicate prompt tokens.
  *Secondary trade-off:* The quest UI requires structured assets/copy so it feels engaging, and fixed redirect rules may occasionally clip a valid tangent.
* **"Multi-device voice + text tutoring" vs. "\$20–\$50/mo spend cap"**
  *Resolution (Dynamics + Beforehand Cushioning + Cheap Dispensables):* Replace realtime voice streaming with push-to-talk `MediaRecorder` + low-cost batch STT (active-card vocabulary hints), skip LLM calls on 1st-try correct deterministic solves, route routine turns to small models, and wrap all paid calls in an atomic `monthly_spend_rollups` circuit breaker that falls back to browser Web Speech API and deterministic drills when capped.
  *Secondary trade-off:* Push-to-talk feels less fluid than live voice, and fallback browser STT accuracy varies across devices and child voices.
* **"Stateless per-card chat" vs. "catching recurring misconceptions across cards"**
  *Resolution (Preliminary Action + Segmentation):* Wipe raw conversation history between problem cards to prevent drift and token bloat, while injecting a compact (~80-token) read-only server diagnostic struct (`skill_status`, last 2 `recent_error_codes`, `pacing_state`).
  *Secondary trade-off:* Requires maintaining structured error codes per deterministic generator and rubric dimension.
* **"Deep mastery evidence" vs. "low parent review overhead"**
  *Resolution (Preliminary Action + Blessing in Disguise):* Distill each session at the end into a compact status summary (Independent / Hinted / Struggling / `[Prerequisite Gap]`) with 1–2 evidence snippets. Treat errors and hint use as spaced re-check and prerequisite step-down signals instead of simple score penalties.
  *Secondary trade-off:* Small end-of-session distillation cost and risk of occasional lucky guesses unless validated by Guardian / Boss Stage cold transfer checks.

### Ideal Final Result (IFR)

Most tutoring turns run on zero-marginal-cost deterministic checks, instant 1st-try UI feedback, and cheap text models inside a distraction-free, visual-first quest map. The child sees engaging progression and Boss Stages without roleplay drift; the LLM acts as a stateless, non-sycophantic coach over verified truth and a compact diagnostic struct; and the parent reviews concrete mastery evidence in under a minute while hard server-side caps protect both daily screen time and the \$20–\$50/month budget.

## Goals vs. Non-Goals

* **In-Scope Goals:**
  * Single-child adaptive tutoring starting around 2nd grade with no hard grade ceiling (deepening reasoning before jumping blindly into abstract notation).
  * Unified 4-pillar architecture (`curriculum/`, `session/`, `eval/`, `admin/`) with subjects as skill-graph tags rather than separate pipelines.
  * Deterministic server-side verification for math and logic (with 4 visual widgets, answer-equivalence normalizer, and 500-seed property tests) and a 3-rung scaffold for reading, critical thinking, and rhetoric.
  * Branching fog-of-war quest map and Boss Stages in the UI, with strict topic lock and anti-sycophancy coaching rules.
  * Text input plus push-to-talk batch STT voice input (`MediaRecorder` + Deepgram Nova-3/Whisper) with `Send` / `Re-record` / tap-a-word repair, and browser Web Speech API as cap-hit fallback.
  * Multi-device web access with strict parent OAuth and child device-paired PIN authentication.
  * Parent dashboard with summary-first mastery evidence, full drill-down transcripts, deterministic 25-minute session arc (with wrap-up closer), and a hard monthly API spend cap inside \$20–\$50/month.

* **Out-of-Scope Non-Goals:**
  * Forking or running `HKUDS/DeepTutor`.
  * Open web search, child-accessible code execution, or untrusted plugin tools.
  * Open-ended anime roleplay, fan chat, or emotional-dependency ("best friend") personas.
  * Full-duplex realtime voice-to-voice streaming (WebRTC/Realtime API).
  * Custom local model hosting, fine-tuning, or multi-family SaaS/LMS billing.
  * Gamified XP economies detached from verified mastery evidence.

## Alternatives Weighed

* **`HKUDS/DeepTutor` as-is or forked:** Rejected by author's delegated decision. Built for university/adult document Q&A, knowledge graphs, code execution, and multi-agent research loops. Stripping out its unsafe or irrelevant features leaves more attack surface and upstream merge debt than building a minimal purpose-built web app.
* **Pure custom all-in-one build across all 6 subjects on day one:** Rejected by author's delegated decision. Authoring adaptive curricula, deterministic evaluators, and rubrics for math, science, engineering, critical thinking, logic, and rhetoric simultaneously guarantees shallow prompts and high maintenance debt.
* **Separate-app hybrid (mandatory Beast Academy / Khan Academy + custom tutor):** Deferred. Keeps the child on one URL, one PIN, and one parent dashboard in V1; Beast Academy / Khan Academy remains an optional external math companion only if acceleration outruns custom generator authoring past 4th–5th grade.
* **Realtime bidirectional voice streaming (WebRTC / Realtime API):** Rejected due to cost. At roughly \$0.06–\$0.24/min, 30 min/day runs \$54–\$216/month before reasoning calls, exceeding the \$20–\$50/month budget.
* **Separate LLM topic-gate call before coaching:** Rejected due to latency and duplicate prompt tokens. Merged into a single structured JSON response (`intent` + `reply`).
* **Local-only hosting (Mac on home Wi-Fi):** Rejected. Fails the multi-device access requirement outside the home.

## Key Decisions & Staging for Next Steps

All architectural, pedagogical, safety, and staging decisions are locked as follows:

1. **Architecture Strategy — Thin Custom Single-App:**
   Build one minimal custom web app around the 4 horizontal pillars (`curriculum/`, `session/`, `eval/`, `admin/`) with subjects as skill-graph tags. Keep parameterized deterministic generators for Math and Logic inside the app so the child has one URL, one PIN, and one parent dashboard. Reserve Beast Academy / Khan Academy as an optional external companion only if acceleration passes 4th–5th grade faster than new generator families are authored.
   *Trade-off:* Incremental engineering effort is needed to add advanced math generator families as he accelerates.

2. **V1 Subject Slice, Visual Primitives & 3-Rung Scaffold:**
   * **V1 Track A (Quantitative & Logic — `[Deterministic]`):** Parameterized 2nd-grade-to-pre-algebra math (mental math, multi-step word problems, number theory/patterns, fractions/ratios, estimation bounds) and formal logic puzzles (deduction grids, sequences, if-then rules, spotting contradictions), verified by pure server-side TypeScript functions with zero `eval` and zero LLM grading.
     * *4 Reusable JSON-Driven Visual Widgets (`session/`):* (a) Number Line / Bar Model SVG, (b) interactive 2D Logic Deduction Grid, (c) Structured Fraction & Remainder Input Slots, and (d) Pre-Algebra Balance Scale widget.
     * *Input Normalizer & Property Tests (`eval/`):* Deterministic answer-equivalence normalizer stripping trailing units, normalizing number words, and enforcing per-card fraction equivalence rules. Build-time property tests run **500 random seeds per generator** to verify unique solutions, age-safe bounds, and zero invalid states.
     * *Zero-Cost 1st-Try Correct Solves:* Skip LLM calls completely on 1st-try correct `[Deterministic]` solves and return instant deterministic UI feedback at \$0.
   * **V1 Track B (Argument & Expression — 3-Rung Scaffold):**
     * **Rung 1 (`[Deterministic]`):** Tap the evidence sentence or identify the flawed claim.
     * **Rung 2 (`[Rubric-Graded]`):** Guided 3-slot visual builder ("My claim" / "Because" / "Clue from the text").
     * **Rung 3 (`[Rubric-Graded]`):** Un-scaffolded 2–4 sentence response.
     * *Boolean Rubric JSON:* Grade Track B via 3 explicit boolean fields (`has_claim`, `reason_supports_claim`, `cites_specific_detail`) calibrated with few-shot examples of 7–8-year-old phonetic spelling and dictated run-on sentences; never penalize spelling or grammar unless mechanics is the target node.
   * **Phase 3 Expansion (after 30 days of consistent use):** Add **Science** and **Engineering Mindset** as new skill-graph tags and scenario templates on the same 4 pillars.

3. **Hosting, Database, Auth & Model Routing Stack:**
   * **App & Hosting:** Single Next.js (App Router, TypeScript) web app deployed on Vercel or Netlify (free/hobby tier keeps hosting near \$0/month).
   * **Database:** Managed Postgres (Supabase or Neon free tier) with tables: `users`, `paired_devices`, `sessions`, `transcript_turns`, `skill_nodes` (including `prerequisite_ids`), `mastery_evidence`, `daily_caps`, `usage_ledger`, and an indexed `monthly_spend_rollups` table updated atomically alongside `usage_ledger` so per-turn circuit-breaker checks read a single row.
   * **Two-Role Device-Paired Auth:** Parent logs in via standard OAuth/email (for `/parent`, transcripts, cap changes, and device pairing). Child accesses tutoring on any parent-paired tablet or laptop using a parent-minted `paired_devices` HTTP-only cryptographic cookie token alongside a 4-digit PIN (with exponential backoff after 5 failed attempts). Pairing a child device immediately exits the `/parent` session.
   * **Model Routing & Single-Hop Structured Response:** Low-cost fast model (e.g., Gemini Flash / GPT-4o-mini / Claude Haiku) for 85–90% of turns (Socratic hints, end-of-session parent summary); stronger reasoning model reserved for placement calibration and Track B rubric checks. Merge topic gating and Socratic coaching into a single structured JSON response (`intent: "on_task" | "off_topic" | "give_me_answer"` + `reply`) with a hard 250-token output ceiling per child-facing turn.

4. **Voice Architecture — Phase 1 Push-to-Talk Batch STT:**
   * Realtime bidirectional audio-to-audio APIs are forbidden.
   * Ship push-to-talk voice input in **Phase 1** using `MediaRecorder` + low-cost batch STT (Deepgram Nova-3 or Whisper) seeded with active-card vocabulary hints.
   * Demote browser Web Speech API to the **zero-cost fallback** when the monthly spend cap trips.
   * Replace raw cursor text editing on voice transcripts with child-friendly tablet controls: large `Send` and `Re-record` buttons plus **tap-a-word repair** before submission so STT errors never penalize the child.
   * Optional browser tap-to-read-aloud speech synthesis in V1; optional cached neural TTS for hints deferred to Phase 3.

5. **Budget, 25-Minute Session Arc & Safety by Construction:**
   * **Monthly Hard Cap (\$40 target inside \$20–\$50/month):** ≤\$15 text LLM dialogue/hints (including merged single-hop `intent` classification), ≤\$10 batch STT, ≤\$5 rubric grading, and \$10 buffer. Enforced via both a provider-side hard billing cap and an atomic server-side `usage_ledger` + `monthly_spend_rollups` circuit breaker with per-turn idempotency keys and a 6 turns/min rate limit. Parent alert at 80%; at 100%, pause paid LLM/STT calls, keep deterministic Track A + Rung 1 Track B drills operational, and fall back to browser Web Speech API.
   * **Deterministic 25-Minute Session Arc:** Server-side timer (default 25 min/day, configurable by parent):
     * **Min 0–4:** Warm-up / due Cold Transfer Checks ("Guardian / Boss Stages").
     * **Min 4–20:** Alternating Track A / Track B Frontier cards with max 1–2 diagnostic probes triggered only on clean streaks.
     * **Min 20–25:** High-success familiar closer card before wrap-up, then block new quests until the next day.
   * **Stateless Chat, Stateful Diagnostics & Frustration Breaker:** Wipe raw conversation history between problem cards, injecting only a compact (~80-token) read-only server diagnostic JSON (`skill_status`, last 2 `recent_error_codes` on the node, and `pacing_state`). Enforce a **2-strike frustration breaker**: 2 consecutive failed cards on the same node (after walkthroughs) automatically step down to a `prerequisite_ids` check and flag `[Prerequisite Gap]` on the parent summary.
   * **Safety by Construction:** Zero open web search, zero child-accessible code execution, zero open chat box. Game/anime framing stays in the UI state machine (branching fog-of-war quest map, short 1–2 sentence mission titles, mastery badges, Boss Stages), never in LLM roleplay or "best friend" personas. Tone rule: encouraging about effort and process, strictly honest about correctness, max 2 hints before walkthrough + fresh retry.

6. **Mastery Ladder, Quest Map, Domain Definitions & Parent View:**
   * **Mastery Ladder (`Attempted → Practicing → Mastered`):** *Mastered* requires **3 consecutive unassisted solves** on fresh parameterized variants plus **1 delayed cold transfer check** on a later day with zero hints ("Guardian / Boss Stage"). Every mastery item is explicitly tagged `[Deterministic]` or `[Rubric-Graded]` with clickable transcript turn IDs.
   * **Branching Fog-of-War Quest Map:** Render `skill_nodes` as a branching fog-of-war quest map where clearing a node reveals 2–3 adjacent choices for child autonomy.
   * **Non-Math Domain Definitions:**
     * *Logic:* Deduction grids, pattern/sequence rules, if-then conditions, and spotting contradictions — pass criterion is selecting or constructing the consistent answer verified deterministically.
     * *Rhetoric & Critical Thinking:* Progressing through Track B Rung 1 (deterministic tap), Rung 2 (3-slot visual builder), and Rung 3 (2–4 sentence response) — pass criterion is boolean `has_claim`, `reason_supports_claim`, and `cites_specific_detail` grounded in the prompt.
     * *Science & Engineering Mindset (Phase 3):* Estimating reasonable numeric bounds, isolating one variable in a failing system (hypothesis-test-revise), and naming a constraint trade-off — pass criterion is a bounded estimate or a testable single-variable fix with stated trade-off.
   * **Parent Dashboard Hierarchy:** Summary-first (<60-second scan: daily time, live monthly spend vs. cap, skills moved with `[Deterministic]`/`[Rubric-Graded]` tags, any `[Prerequisite Gap]` flags, top 2 recurring mistake patterns, 1 offline discussion prompt), with full raw transcripts behind drill-downs.

### Reordered V1 Sequence

* **Phase 0:** Spec, DB schema (including `paired_devices`, `prerequisite_ids`, `usage_ledger`, and `monthly_spend_rollups`), and budget lock.
* **Phase 1:** Core Kid Loop (Track A + 3-rung scaffolded Track B, 4 reusable JSON-driven visual widgets, answer-equivalence normalizer + 500-seed property tests, push-to-talk `MediaRecorder` + batch STT with `Send` / `Re-record` / tap-a-word repair, spend/time gates, minimal dev/session view).
* **Phase 2:** Two-role device-paired PIN auth (cryptographic cookie + 4-digit PIN + exponential backoff + auto-exit `/parent`), automated wrap-up buffer UX, and the under-60-second Parent Dashboard + transcript drill-downs.
* **Phase 3:** Science and Engineering Mindset tags after 30 days of consistent use (plus optional cached neural TTS for hints).
