# Goldfish Review Report — Stage 7 (Critic Review)

**Target:** `docs/designs/adaptive-second-grade-tutor-design.md` (`FeatureRange`: lines 1–245)

## Reviewer Status

| Reviewer | Status |
| --- | --- |
| `egm-design` | completed |
| `egm-structural` | completed |
| `egm-style` | completed |

## Prioritized Findings (Blockers -> Major -> Nits)

### 1. Missing `Risks & Mitigations` Section - Severity: Blocker
* **Reviewer Lens:** `egm-design`, `egm-structural` (deduplicated)
* **Affected Scope:** End of `FeatureRange` (lines 240–245, `## Non-Functional Requirements`)
* **Discrepancy Description**: `feature-spec-standard.md` requires a dedicated section identifying failure modes, security implications, scalability limits, and mitigations. Lines 1–245 contain `## Open Questions` and `## Non-Functional Requirements`, which state targets rather than concrete risks and failure modes.
* **Rationale & Recommendation**: Add a `## Risks & Mitigations` section covering child-safety/LLM failure modes, vendor outages, auth/PIN lockout, and spend-cap overshoot.

### 2. Non-Atomic Spend-Cap Enforcement (TOCTOU Overshoot) - Severity: Blocker
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Technical Plan — `admin/` (line 156), Voice Push-to-Talk Flow (line 191), Non-Functional Requirements (line 243)
* **Discrepancy Description**: The spec claims the server checks `monthly_spend_rollups` atomically before execution and writes billed cost in one transaction. Checking *before* an external HTTP call and writing *after* it is not atomic across concurrent requests.
* **Rationale & Recommendation**: Reserve an estimated upper-bound cost in `monthly_spend_rollups` inside a transaction *before* calling the vendor, then reconcile (refund the delta) after the response returns.

### 3. Unbounded Audio Uploads & Missing `/api/tutor/stt` Rate Limit - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Core API Surface (line 181), Voice Push-to-Talk Flow (lines 189–192), Non-Functional Requirements (line 243)
* **Discrepancy Description**: The 6 turns/min rate limit covers child turns, not `/api/tutor/stt` re-record uploads. No max clip duration or payload byte size is specified.
* **Rationale & Recommendation**: Enforce a hard max clip duration (e.g., 30–60s), max byte size, and a separate per-minute rate limit on `/api/tutor/stt`.

### 4. Per-Bucket Spend Caps Not Enforced by the Circuit Breaker - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Goals (line 34), `monthly_spend_rollups` (line 170), Voice Push-to-Talk Flow (line 191)
* **Discrepancy Description**: The table tracks `llm_cents`, `stt_cents`, and `rubric_cents` alongside `total_cents`, but the circuit-breaker logic only checks `total_cents >= cap_cents` (4000).
* **Rationale & Recommendation**: Enforce independent bucket checks (`llm_cents <= 1500`, `stt_cents <= 1000`, `rubric_cents <= 500`) in addition to the overall `total_cents` cap.

### 5. Single-Hop LLM `intent` + `reply` Lacks Output Validation & Answer-Leakage Guard - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Goals (line 32), CUJ 5 (line 85), `eval/` (line 155)
* **Discrepancy Description**: Merging topic-gating and Socratic coaching into one LLM call defines no fallback for malformed/truncated JSON (at the 250-token cap), prompt injection, or accidental Track A answer disclosure during hints 1–2.
* **Rationale & Recommendation**: Require strict schema validation with a deterministic fallback redirect on parse failure, and add a server-side check against the known Track A ground-truth answer before displaying `reply`.

### 6. Child Audio & Transcript Data-Retention / Vendor Privacy Undefined - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** `eval/` (line 155), `/api/tutor/stt` (line 181), Non-Functional Requirements (line 242)
* **Discrepancy Description**: Does not state whether raw `MediaRecorder` audio clips are discarded after transcription or whether zero-retention / no-training API tiers are required for LLM and STT vendors.
* **Rationale & Recommendation**: Specify ephemeral in-memory audio handling (no persistent object storage) and add vendor no-training/zero-retention requirements to `Open Questions`.

### 7. Missing Device-Revocation API & Cookie Security Attributes - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** `paired_devices` (line 163), Core API Surface (lines 174–185)
* **Discrepancy Description**: `paired_devices` includes `revoked_at`, but there is no API route to list or revoke paired devices, and cookie attributes beyond `HTTP-only` (`Secure`, `SameSite`, TTL) are omitted.
* **Rationale & Recommendation**: Add `/api/parent/devices` (list/revoke), specify `Secure` + `SameSite=Lax|Strict`, and verify `revoked_at IS NULL` on child/tutor API calls.

### 8. Unspecified Vendor Outage / Timeout Degradation - Severity: Major
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** Open Questions (line 50), CUJ 8 (lines 99–103), Voice Push-to-Talk Flow (line 191)
* **Discrepancy Description**: Fallback to deterministic drills and Web Speech API is specified only for the 100% monthly spend cap, not for HTTP 429s, 5xx errors, or timeouts.
* **Rationale & Recommendation**: Define explicit request timeouts and automatic degradation to deterministic hints/walkthroughs and Web Speech API on vendor errors without incrementing the 2-strike counter.

### 9. Unlinked Attribution in `Alternatives Considered` Rejection Rationales - Severity: Major
* **Reviewer Lens:** `egm-structural`
* **Affected Scope:** `## Alternatives Considered`, lines 200, 206, 212, 218, 224, 230, 236
* **Discrepancy Description**: All seven alternatives begin `**Reason for Rejection**: Rejected by author:` (or `Deferred by author:` on line 212) without linking an issue, discussion, or PR.
* **Rationale & Recommendation**: Drop the prefix and state the concrete technical/scope trade-off directly (or link the decision record if one exists).

### 10. Subjective Baseline, Uncalibrated Targets & Cross-Section Repetition - Severity: Major
* **Reviewer Lens:** `egm-style`
* **Affected Scope:** `Overview` (line 11), `Goals` (lines 27–34), `Technical Plan` (lines 145–156), `NFRs` (lines 242–244)
* **Discrepancy Description**: *"reads and types reasonably well"* is subjective; *"<60-second parent review"* reads as a verified metric rather than a target; and exact schema constants (`~80-token`, `250 output tokens`, `500 random seeds`, 3 boolean rubric keys) repeat across sections.
* **Rationale & Recommendation**: Replace subjective phrasing with a concrete baseline, phrase `<60-second` as a design target, and trim `Goals` to measurable outcomes.

### 11. Decorative Adverbs, Promotional Adjectives & Formatting Symmetry - Severity: Nit
* **Reviewer Lens:** `egm-style`, `egm-structural` (deduplicated)
* **Affected Scope:** Lines 7, 11, 13, 28, 30–31, 33, 50–53, 59–103, 145–156, 198–244
* **Discrepancy Description**: Overuse of *"immediately"*, *"strict"*, *"completely"*, *"minimal"*, *"low-cost"*, *"high-success"*, *"graceful"*, *"out-of-the-box"*, and *"Demote"*; asymmetric horizontal rule on line 238; inconsistent bold/colon placement (`**Label:**` vs. `**Label**:`).
* **Rationale & Recommendation**: Trim decorative modifiers, standardize bold/colon punctuation, and apply horizontal rules consistently.

### 12. Global PIN Lockout Scope & `idempotency_key` Uniqueness - Severity: Nit
* **Reviewer Lens:** `egm-design`
* **Affected Scope:** `users` (line 162), `transcript_turns` (line 166), `/api/tutor/turn` (line 182)
* **Discrepancy Description**: `failed_pin_attempts`/`locked_until` has no parent override noted; `idempotency_key` lacks an explicit `UNIQUE` constraint and retry contract.
* **Rationale & Recommendation**: Add a one-tap PIN unlock/reset on `/parent`, add `UNIQUE` on `idempotency_key`, and state that retries return the existing turn result without re-billing.
