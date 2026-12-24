# Goldfish Annotated Review Report

**Status:** resolved
**Target:** `docs/designs/adaptive-second-grade-tutor-design.md` (`lines 246–355`)

## Prioritized Findings & AI Suggestions

### [Issue 1] [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   **Affected Scope:** [Lines 248–268](docs/designs/adaptive-second-grade-tutor-design.md#L248-L268), [Line 318](docs/designs/adaptive-second-grade-tutor-design.md#L318) (Phase 0 & Phase 2 target files)
*   **Discrepancy Description:** Four `Open Questions` remained open (Vercel vs. Netlify; Supabase vs. Neon + Auth.js; Gemini vs. OpenAI vs. Anthropic; Deepgram Nova-3 vs. OpenAI Whisper).
*   ***AI Suggestion:*** RESOLVED (ESCALATED -> LOCKED BY DELEGATED DECISION)
*   ***Resolution:*** Locked all 4 bindings in `Technical Plan`: Hosting = **Vercel**, Postgres & Parent Auth = **Supabase** (`pg@^8` + `@supabase/supabase-js@^2` + `@supabase/ssr@^0.5`), LLM = **Google Gemini** (`@google/genai@^1`: `gemini-2.5-flash` + `gemini-2.5-pro`), Batch STT = **Deepgram Nova-3** (`@deepgram/sdk@^3`, `keyterm` hints, `mip_opt_out=true`).

### [Issue 2] [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (exact packages, `.env.example`, `vitest.config.ts`, `scripts/migrate.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`).

### [Issue 3] [`egm-implementation-readiness`] - Severity: Blocker
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (inline column-level DDL for all 9 tables, `UNIQUE(idempotency_key)`, indexes, and 2-step `reserveSpend`/`reconcileSpend` SQL on `monthly_spend_rollups`).

### [Issue 4] [`egm-implementation-readiness`, `egm-codebase-details`] - Severity: Blocker
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (`src/lib/types.ts` shared contracts including `coach_hint: string | null`, plus full 12-route HTTP API contract table).

### [Issue 5] [`egm-codebase-details`] - Severity: Major
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (Phase 1 `src/admin/auth.ts` dev-only stub throwing `500` in production, upgraded in Phase 2).

### [Issue 6] [`egm-implementation-readiness`] - Severity: Major
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (Postgres-backed rate limits, 45s/2 MB clip cap, `scrypt` PIN backoff `30s * 2^(n-5)` max `900s`, 80% in-app banner, per-bucket caps, unit allowlist + number words `zero`–`one hundred`, `boss_due_at + 24h` in `FAMILY_TIMEZONE`, cached `idempotency_key` replay, neutral retry fallback).

### [Issue 7] [`egm-implementation-readiness`, `egm-codebase-details`, `egm-style`] - Severity: Major
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (concrete property-test assertions and Phase 0/1/2 build/test checkpoints).

### [Issue 8] [`egm-style`] - Severity: Major
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (cleaned phrasing and moved implementation weeds out of `Overview`/`Goals`).

### [Issue 9] [`egm-implementation-readiness`] - Severity: Nit
*   ***AI Suggestion:*** PROPOSE FIX — **Applied** (split into 53 single-file entries; moved Phase 3 Science/Engineering generators to `Future Improvements`).
