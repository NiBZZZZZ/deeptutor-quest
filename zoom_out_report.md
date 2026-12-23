# Goldfish Review Report — Stage 5 (Initial Zoom Out Review)

**Target:** `docs/designs/adaptive-second-grade-tutor-design.md` (lines 1–355)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |
| `egm-inventive-catalyst` | completed |

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Over-engineered Spend Rollup & Concurrency Machinery for a Single-Child App - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Technical Plan — Core Data Model` (lines 158–170), `admin/` (line 156), `Detailed Implementation Plan` #2, #3, #10 (lines 258–264, 292–294)
* **Discrepancy Description**: Proposes 9 Postgres tables, a separate denormalized `monthly_spend_rollups` table kept in atomic sync with `usage_ledger`, per-turn `idempotency_key` deduplication, and a 6 turns/min rate limiter for a single 7–8-year-old doing ~15–30 turns/day.
* **Rationale & Recommendation**: `SUM(cost_usd_cents)` over `usage_ledger` for the current month scans a few hundred rows (<1 ms). Maintaining a separate rollup table adds atomic-update and drift complexity with no performance bottleneck to justify it (Premature Optimization / YAGNI). Drop `monthly_spend_rollups` and query `usage_ledger` directly; keep rate limiting/idempotency minimal.

### 2. Open Vendor Bindings Conflict with Auth.js-Specific Route & Speculative Adapters - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Open Questions` (lines 46–53) vs. `Detailed Implementation Plan` #4 (`src/lib/adapters/*`, lines 266–268) and #16 (`src/app/api/auth/[...nextauth]/route.ts`, line 318)
* **Discrepancy Description**: `Open Questions` leaves Supabase Auth vs. Auth.js open, yet Phase 2 hardcodes an Auth.js-specific route (`[...nextauth]/route.ts`). It also introduces vendor-neutral `llm.ts` and `stt.ts` adapter boundaries solely to defer picking a vendor.
* **Rationale & Recommendation**: Lock the 4 vendor decisions before finalizing the implementation plan, remove the Auth.js-specific filename until Auth.js is chosen, and call the selected SDK directly from one thin server module instead of designing a speculative multi-vendor abstraction.

### 3. Speculative Phase 3 Files Listed in the V1 Implementation Plan - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Detailed Implementation Plan` #18 (`Phase 3 — Future Domain Expansion`, lines 326–330)
* **Discrepancy Description**: `Non-Goals` (line 44) explicitly defers Science and Engineering Mindset until after 30 days of V1 usage, yet the plan lists `src/curriculum/generators/science.ts`, `engineering.ts`, and feature-flag gating.
* **Rationale & Recommendation**: Violates YAGNI. Remove Phase 3 files and feature-flag plumbing from the V1 implementation plan; the declarative `skill_nodes` schema is already sufficient extensibility.

### 4. Custom Device-Pairing & PIN-Lockout Protocol Instead of Standard Auth - Severity: Major
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Goals` (line 33), `Core Data Model` (`users`, `paired_devices`, lines 162–163), `admin/auth.ts` (lines 314–316)
* **Discrepancy Description**: Designs a bespoke auth flow (parent OAuth/email → mint `paired_devices` HTTP-only cryptographic cookie token → immediately terminate `/parent` session → custom 4-digit PIN hashing and exponential backoff in Postgres).
* **Rationale & Recommendation**: Reinvents security-sensitive authentication primitives. Standard providers (Supabase Auth / Auth.js) already handle sessions, token rotation, and rate limiting. Prefer a simpler standard-auth pattern (e.g., separate parent vs. child auth session/role) unless the custom shared-device handoff is strictly non-negotiable.

### 5. Global Spend Cap Kills All Paid Features Together - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Goals` (line 34), `Core Data Model` (`monthly_spend_rollups`, line 170), `Voice Push-to-Talk & Spend-Cap Fallback Flow` (line 191), `src/admin/caps.ts` (line 294)
* **Discrepancy Description**: The document defines separate budget buckets (≤\$15 text LLM, ≤\$10 batch STT, ≤\$5 rubric, \$10 buffer) and tracks `llm_cents`, `stt_cents`, and `rubric_cents` separately, yet the circuit breaker checks only `total_cents >= cap_cents`. If one noisy bucket (e.g., batch STT) overspends, it kills Socratic hints and Track B rubric grading too.
* **Rationale & Recommendation**: Gate each capability independently (`stt_cents` degrades only voice to browser Web Speech API; `llm_cents` degrades only coaching; `rubric_cents` degrades only Track B Rung 2/3), with an optional explicit draw from the shared \$10 buffer.

### 6. Track A Hints Vanish Entirely When the Spend Cap Trips - Severity: Major
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Goals` (line 34), `CUJ 8` (line 103), `Core API Surface` (`/api/tutor/turn`, line 182)
* **Discrepancy Description**: When the 100% spend cap trips, Track A stays active for drills, but all misconception hints are assumed to come from the fast-tier LLM. Incorrect answers at cap lose scaffolding completely.
* **Rationale & Recommendation**: Emit 1–2 static, parameterized Socratic hint strings keyed by `error_code` directly from the Track A generators (`src/curriculum/generators/*.ts`). Use them both as the 100%-cap fallback and as a zero-cost first hint before spending LLM tokens.

### 7. Altitude Drops (Implementation Weeds) in `Overview` and `Goals` - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Overview` (lines 11–13), `Goals` (lines 27–34)
* **Discrepancy Description**: High-level `Goals` includes directory names (`curriculum/`, `session/`), `500 random seeds`, `~80-token`, `250 output tokens`, exact JSON field names (`has_claim`, `reason_supports_claim`, `cites_specific_detail`), and table names (`paired_devices`, `usage_ledger`, `monthly_spend_rollups`).
* **Rationale & Recommendation**: Move concrete schema names, token limits, seed counts, and JSON keys down into `Technical Plan` / `Detailed Implementation Plan` so `Overview` and `Goals` stay focused on user outcomes and constraints.

### 8. Scope-Creep Risk in Bespoke Answer-Equivalence Normalizer - Severity: Nit
* **Reviewer Lens:** `egm-zoom-out`
* **Affected Scope:** `Goals` (line 28), `eval/normalizer.ts` (lines 154, 280–282)
* **Discrepancy Description**: Parsing free-form trailing units, number words, and fraction equivalence rules from scratch can become a brittle mini-parser.
* **Rationale & Recommendation**: Lean on the already-planned structured input widgets (`FractionRemainderSlots.tsx`) so Track A answers arrive mostly pre-structured, keeping `normalizer.ts` trivial.

### 9. Pre-Flight Spend Check vs. Atomic Post-Call Accounting - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `Technical Plan` (`admin/`, line 156), `src/lib/db.ts` (line 264), `src/admin/caps.ts` (line 294)
* **Discrepancy Description**: "Checks `monthly_spend_rollups` atomically before execution and writes billed cost... in one transaction" implicitly couples a local DB lock with an external vendor call.
* **Rationale & Recommendation**: For a single child rate-limited to 6 turns/min, the \$10 buffer already absorbs realistic overshoot; keep the DB transaction sub-millisecond and avoid holding locks across external STT/LLM calls (or reserve `reserved_cents` pre-call and reconcile post-call).

### 10. Unhandled Malformed Structured JSON Fallback - Severity: Nit
* **Reviewer Lens:** `egm-inventive-catalyst`
* **Affected Scope:** `src/lib/adapters/llm.ts` (line 268), `src/eval/coach.ts` & `src/eval/rubric.ts` (line 286)
* **Discrepancy Description**: Assumes `generateCoachTurn` and `gradeTrackBRubric` always return valid structured JSON (`intent` + `reply` or 3 booleans). Even with provider schema modes, timeouts or refusals occur.
* **Rationale & Recommendation**: Define a bounded deterministic fallback (neutral retry prompt, card state unchanged, zero silent pass/fail advancement) on schema parse failure or timeout.
