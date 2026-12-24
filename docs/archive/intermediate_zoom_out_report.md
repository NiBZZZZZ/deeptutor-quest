# Goldfish Review Report — Stage 8 (Intermediate Zoom Out Review)

**Target:** `docs/designs/adaptive-second-grade-tutor-design.md` (lines 1–355)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-zoom-out` | completed |

**Summary Note:** All 10 Stage 5 findings (`zoom_out_report.md`) remain open because the document has not been revised since Stage 5. No new complexity or scope was added.

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Over-engineered Spend Rollup & Concurrency Machinery - Severity: Major
* **Scope:** `Technical Plan — Core Data Model` (lines 158–170), `admin/` (line 156), `Detailed Implementation Plan` #2, #3, #10 (lines 258–264, 292–294)
* **Discrepancy:** Still specifies a separate `monthly_spend_rollups` table kept in atomic sync with `usage_ledger`, per-turn `idempotency_key`, and a 6 turns/min rate limiter for a single learner doing ~15–30 turns/day.
* **Recommendation:** Drop `monthly_spend_rollups` and query `SUM(cost_usd_cents)` directly on `usage_ledger` for the current month.

### 2. Open Vendor Bindings Conflict with Hardcoded Auth.js Route & Speculative Adapters - Severity: Major
* **Scope:** `Open Questions` (lines 46–53) vs. `Detailed Implementation Plan` #4 (`src/lib/adapters/*`, lines 266–268) and #16 (`src/app/api/auth/[...nextauth]/route.ts`, line 318)
* **Discrepancy:** Auth provider is still open (Supabase Auth vs. Auth.js), yet Phase 2 hardcodes `[...nextauth]/route.ts`. Vendor-neutral `llm.ts` / `stt.ts` adapters exist only to defer vendor selection.
* **Recommendation:** Lock the 4 open vendor decisions before finalizing the implementation plan, remove the Auth.js-specific filename until chosen, and call the chosen SDK directly from one thin server module.

### 3. Speculative Phase 3 Files in the V1 Implementation Plan - Severity: Major
* **Scope:** `Detailed Implementation Plan` #18 (lines 326–330)
* **Discrepancy:** `Non-Goals` (line 44) defers Science and Engineering Mindset until after 30 days of V1 usage, yet Phase 3 files (`science.ts`, `engineering.ts`) and feature-flag gating remain in the plan.
* **Recommendation:** Remove Phase 3 files and feature-flag plumbing from the V1 plan; `skill_nodes` already provides extensibility.

### 4. Custom Device-Pairing & PIN-Lockout Protocol - Severity: Major
* **Scope:** `Goals` (line 33), `Core Data Model` (`users`, `paired_devices`, lines 162–163), `admin/auth.ts` (lines 314–316)
* **Discrepancy:** Still designs a bespoke auth flow (cryptographic cookie minting, immediate `/parent` logout, custom 4-digit PIN hashing and exponential backoff in Postgres).
* **Recommendation:** Prefer standard provider-managed auth/sessions/rate-limiting (separate parent vs. child role) unless the shared-device handoff is strictly non-negotiable.

### 5. Global Spend Cap Kills All Paid Features Together - Severity: Major
* **Scope:** `Goals` (line 34), `monthly_spend_rollups` (line 170), `Voice Push-to-Talk & Spend-Cap Fallback Flow` (line 191), `src/admin/caps.ts` (line 294)
* **Discrepancy:** Tracks separate budget buckets (`llm_cents`, `stt_cents`, `rubric_cents`), yet the circuit breaker checks only `total_cents >= cap_cents`.
* **Recommendation:** Gate each capability independently so one noisy bucket (e.g., batch STT) degrades only itself rather than shutting down coaching and rubric grading.

### 6. Track A Hints Vanish When the Spend Cap Trips - Severity: Major
* **Scope:** `Goals` (line 34), `CUJ 8` (line 103), `/api/tutor/turn` (line 182)
* **Discrepancy:** Track A drills stay active at 100% cap, but all misconception hints depend on the fast-tier LLM.
* **Recommendation:** Emit 1–2 static, parameterized Socratic hint strings keyed by `error_code` from Track A generators as both the cap fallback and a zero-cost first hint.

### 7. Altitude Drops (Implementation Weeds) in `Overview` and `Goals` - Severity: Nit
* **Scope:** `Overview` (lines 11–13), `Goals` (lines 27–34)
* **Recommendation:** Move concrete directory names, seed counts, token limits, JSON field names, and table names down into `Technical Plan` / `Detailed Implementation Plan`.

### 8. Scope-Creep Risk in Bespoke Answer-Equivalence Normalizer - Severity: Nit
* **Scope:** `Goals` (line 28), `eval/normalizer.ts` (lines 154, 280–282)
* **Recommendation:** Rely on the planned structured input widgets (`FractionRemainderSlots.tsx`) so Track A inputs arrive pre-structured and `normalizer.ts` stays minimal.

### 9. Pre-Flight Spend Check vs. Atomic Post-Call Accounting - Severity: Nit
* **Scope:** `Technical Plan` (`admin/`, line 156), `src/lib/db.ts` (line 264), `src/admin/caps.ts` (line 294)
* **Recommendation:** Do not hold a DB transaction/lock across external STT/LLM network calls; keep the DB transaction sub-millisecond post-call (or reserve/reconcile).

### 10. Unhandled Malformed Structured JSON Fallback - Severity: Nit
* **Scope:** `src/lib/adapters/llm.ts` (line 268), `src/eval/coach.ts` & `src/eval/rubric.ts` (line 286)
* **Recommendation:** Define a deterministic fallback (neutral retry prompt, card state unchanged) on schema parse failure or timeout.
