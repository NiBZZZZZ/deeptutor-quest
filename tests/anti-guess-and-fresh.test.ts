import { describe, expect, it } from "vitest";
import { fingerprintTrackACard } from "@/curriculum/fingerprint";
import { buildExactCardWorkedExample } from "@/curriculum/lesson-engine";
import {
  getAllSkillNodes,
  getSkillNodeById,
  getTrackAGenerator,
  getTrackBCardFromRegistry,
} from "@/curriculum/registry";
import { classifyCardAntiGuessPolicy } from "@/eval/anti-guess";
import {
  splitPublicAndGradingPayload,
  validateGeneratedTrackBCard,
} from "@/eval/card-validator";
import { applyCardOutcome } from "@/session/state-machine";

describe("anti-guess policy & 3-outcome state machine", () => {
  const sampleNode = getAllSkillNodes()[0];

  it("classifies 2-choice widgets with streakTarget=4 and choiceLock=true", () => {
    const policy = classifyCardAntiGuessPolicy({
      track: "A",
      widget: {
        kind: "odds_compare",
        prompt: "Pick the better odds",
        choices: ["A", "B"],
        option_a: { label: "A", detail: "50% chance of 10" },
        option_b: { label: "B", detail: "25% chance of 30" },
      },
    });
    expect(policy.choiceLock).toBe(true);
    expect(policy.maxAttempts).toBe(1);
    expect(policy.streakTarget).toBe(4);
  });

  it("classifies Track B Rung 1 as 1-attempt choice_lock_small", () => {
    const policy = classifyCardAntiGuessPolicy({
      track: "B",
      rung: 1,
      cardMode: "source_check",
    });
    expect(policy.policy).toBe("choice_lock_small");
    expect(policy.choiceLock).toBe(true);
    expect(policy.maxAttempts).toBe(1);
  });

  it("freezes streak on assisted_pass without triggering gapFlag", () => {
    const res = applyCardOutcome({
      node: sampleNode,
      current: {
        status: "practicing",
        streak: 2,
        consecutiveFailures: 0,
        bossDueAt: null,
        gapFlag: false,
      },
      passedUnassisted: false,
      outcome: "assisted_pass",
      isBossAttempt: false,
    });
    expect(res.nextState.streak).toBe(2);
    expect(res.nextState.consecutiveFailures).toBe(0);
    expect(res.flaggedPrerequisiteGap).toBe(false);
  });

  it("respects custom streakTarget=4 for 2-choice nodes", () => {
    const at3 = applyCardOutcome({
      node: sampleNode,
      current: {
        status: "practicing",
        streak: 2,
        consecutiveFailures: 0,
        bossDueAt: null,
        gapFlag: false,
      },
      passedUnassisted: true,
      outcome: "clean_pass",
      streakTarget: 4,
      isBossAttempt: false,
    });
    expect(at3.nextState.streak).toBe(3);
    expect(at3.nextState.bossDueAt).toBeNull();

    const at4 = applyCardOutcome({
      node: sampleNode,
      current: at3.nextState,
      passedUnassisted: true,
      outcome: "clean_pass",
      streakTarget: 4,
      isBossAttempt: false,
    });
    expect(at4.nextState.streak).toBe(4);
    expect(at4.nextState.bossDueAt).not.toBeNull();
  });
});

describe("zero-repeat Track B selection & AI card validator", () => {
  it("never repeats Track B cards while unseen cards exist, then picks least-recently-seen", () => {
    const seen = new Set<string>();
    const orderedSeen: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      const card = getTrackBCardFromRegistry(
        "ai-hallucination-hunter",
        `ai-hallucination-hunter:test:${i}`,
        orderedSeen[0],
        { excludeSeeds: seen, orderedSeen },
      );
      expect(card).toBeDefined();
      expect(seen.has(card!.card_seed)).toBe(false);
      seen.add(card!.card_seed);
      orderedSeen.unshift(card!.card_seed);
    }

    // After exhausting all 6, least-recently-seen must be picked (not orderedSeen[0])
    const wrapped = getTrackBCardFromRegistry(
      "ai-hallucination-hunter",
      "ai-hallucination-hunter:test:wrap",
      orderedSeen[0],
      { excludeSeeds: seen, orderedSeen },
    );
    expect(wrapped?.card_seed).toBe(orderedSeen[orderedSeen.length - 1]);
  });

  it("validates generated weasel_xray card and strips all secret keys from public_payload", () => {
    const res = validateGeneratedTrackBCard(
      {
        title: "Turbo Scooter Ad Check",
        sentences: [
          "The Zoom Scooter has a 12-inch aluminum deck and rubber tires.",
          "Many experts say it is the fastest scooter on every sidewalk.",
          "Each box includes one helmet voucher and a two-year brake warranty.",
        ],
        prompt: "Tap the sneaky weasel phrase that lacks a real number or source.",
        weasel_options: [
          "12-inch aluminum deck",
          "Many experts say",
          "rubber tires",
          "two-year brake warranty",
        ],
        correct_weasel_index: 1,
        why_clue: "Many experts say gives no names or test numbers.",
        vocab_hints: ["weasel phrase", "evidence"],
      },
      {
        nodeId: "rhetoric-weasel-xray",
        cardSeed: "gen:11111111-1111-4111-8111-111111111111",
        rung: 1,
        cardMode: "weasel_xray",
        gradeBand: "g3-5",
      },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const { public_payload, grading_payload } = splitPublicAndGradingPayload(
      res.value.card,
    );
    expect("correct_weasel_index" in public_payload).toBe(false);
    expect("why_clue" in public_payload).toBe(false);
    expect(grading_payload.correct_weasel_index).toBe(1);
  });

  it("produces deterministic semantic fingerprints for Track A cards", () => {
    const gen = getTrackAGenerator("math-fermi-estimation")!;
    const a = gen("math-fermi-estimation:t1:100", 1);
    const b = gen("math-fermi-estimation:t1:100", 1);
    expect(fingerprintTrackACard(a)).toBe(fingerprintTrackACard(b));
  });

  it("buildExactCardWorkedExample reproduces the exact active Track A card prompt & answer", async () => {
    const node = getSkillNodeById("math-quadratics-systems")!;
    const seed = "math-quadratics-systems:t1:exact-test-42";
    const expected = getTrackAGenerator(node.id)!(seed, 1);

    const example = await buildExactCardWorkedExample({
      node,
      activeCardSeed: seed,
      tier: 1,
      pool: null,
    });

    expect(example).not.toBeNull();
    expect(example!.track).toBe("A");
    expect(example!.card_seed).toBe(seed);
    expect(example!.prompt).toBe(expected.prompt);
    expect(example!.final_answer).toBe(expected.answer.value);
  });
});
