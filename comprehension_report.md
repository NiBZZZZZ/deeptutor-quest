### What this proposes

This document proposes building a custom, child-safe, multi-device Next.js web application to tutor a single 2nd-grade learner (age 7–8) inside a \$40/month cloud API spend cap. The app launches V1 with two tracks—Track A (deterministic Math and Logic rendered with 4 visual SVG/interactive widgets) and Track B (3-rung scaffolded Reading, Critical Thinking, and Rhetoric graded with a 3-boolean rubric that ignores spelling penalties)—organized around four pillars: `curriculum/`, `session/`, `eval/`, and `admin/`. Sessions follow a deterministic 25-minute arc with a branching fog-of-war quest map, push-to-talk voice input with tap-a-word repair, strict single-hop LLM guardrails with per-card chat history wipes, and a 2-strike prerequisite step-down breaker. Access is split between parent OAuth/email (`/parent`, featuring a <60-second summary dashboard and spend/time caps) and a child device-paired cookie plus 4-digit PIN (`/play`).

### How the existing system works, per this document

There is no existing custom tutoring application yet; the repository is a greenfield Next.js layout with no application code written during this design step. Previously, the author considered running `HKUDS/DeepTutor` (a university-level FastAPI + Next.js document RAG and multi-agent workspace with PDF ingestion, open web search, and code sandboxes) and also evaluated `THU-MAIC/OpenMAIC`, full-duplex realtime voice APIs, and local-only hosting, rejecting them due to child-safety exposure, maintenance debt, sycophancy/chat drift, and budget overruns.

---

### Findings

1. **Severity**: Minor
   - **Affected Scope**: Goals (line 31), Technical Plan (line 148), Detailed Implementation Plan (line 290) — `diagnostic probes` and `Frontier cards`
   - **Discrepancy Description & Rationale**: Both terms are used across the document to describe the `Min 4–20` session phase ("alternating Track A / Track B Frontier cards with max 1–2 diagnostic probes triggered only on clean streaks") without being defined. A fresh reader cannot tell what qualifies a node as a "Frontier" card versus a regular active node, or what a "diagnostic probe" checks when triggered on a clean streak (e.g., skipping ahead to a harder node vs. verifying an edge case).

2. **Severity**: Minor
   - **Affected Scope**: Goals (line 32), CUJ 1 (line 61), Technical Plan (line 155), Detailed Implementation Plan (line 286) — `pacing_state`
   - **Discrepancy Description & Rationale**: The compact (~80-token) read-only diagnostic JSON injected into LLM calls lists `skill_status`, last 2 `recent_error_codes`, and `pacing_state`, but `pacing_state` is never defined. It is unclear whether it maps to `sessions.arc_phase`, hint count, elapsed minutes, or struggle/streak state.

3. **Severity**: Nit
   - **Affected Scope**: Detailed Implementation Plan, Item 16 (line 318) vs. Open Questions (line 51) — `[...nextauth]` route path
   - **Discrepancy Description & Rationale**: `Open Questions` states that parent auth is still undecided between Supabase Auth and Auth.js, while Item 16 commits to creating `src/app/api/auth/[...nextauth]/route.ts`. Noting that this route name is a placeholder if Supabase Auth is chosen would avoid confusing an implementer.

4. **Severity**: Nit
   - **Affected Scope**: Goals (line 27), CUJ 6 (line 89), Core Data Model (`mastery_evidence.boss_due_at`, line 167) — "delayed ... on a later day"
   - **Discrepancy Description & Rationale**: The Cold Transfer Check ("Guardian / Boss Stage") is described as due "on a later day" with a `boss_due_at` column, but the document does not state the delay window (e.g., next calendar day, 24 hours, or configurable).
