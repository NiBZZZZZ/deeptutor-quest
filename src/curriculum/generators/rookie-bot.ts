import type { ErrorCode, GeneratorOutput } from "@/lib/types";
import { createRng, randInt } from "./prng";

type RookieCardTemplate = {
  errorKey: ErrorCode;
  problem_prompt: string;
  steps: [string, string, string];
  buggyStep: 1 | 2 | 3;
  vocab_hints: string[];
  hint: string;
  fixExplain: string;
  correctResult: string;
};

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const tmp = x % y;
    x = y;
    y = tmp;
  }
  return x || 1;
}

function buildRemainderCard(rng: () => number): RookieCardTemplate {
  const divisor = randInt(rng, 4, 8);
  const realQ = randInt(rng, 3, 7);
  const realR = randInt(rng, 1, divisor - 1);
  const total = divisor * realQ + realR;
  const wrongQ = realQ - 1;
  const wrongR = realR + divisor; // >= divisor!
  const style = randInt(rng, 0, 1);

  if (style === 0) {
    return {
      errorKey: "remainder_invalid",
      problem_prompt: `Share ${total} stickers equally into ${divisor} bags. Find the quotient and remainder.`,
      steps: [
        `I want to split ${total} into ${divisor} equal groups.`,
        `I give each bag ${wrongQ} stickers, leaving ${wrongR} stickers left over.`,
        `So my answer is ${wrongQ} R ${wrongR}.`,
      ],
      buggyStep: 2,
      vocab_hints: ["remainder", "divisor", "equal groups", "left over"],
      hint: `Check whether the leftover (${wrongR}) is smaller than the group size (${divisor}).`,
      fixExplain: `In Step 2, ${wrongR} stickers left over is at least ${divisor}, so each bag gets 1 more sticker.`,
      correctResult: `${realQ} R ${realR} (since ${realR} < ${divisor}).`,
    };
  }

  return {
    errorKey: "remainder_invalid",
    problem_prompt: `Divide ${total} berries evenly among ${divisor} birds.`,
    steps: [
      `Set up the division: ${total} ÷ ${divisor}.`,
      `Test ${wrongQ} berries each: ${divisor} × ${wrongQ} = ${divisor * wrongQ}.`,
      `Stop with ${wrongR} left over and write ${wrongQ} R ${wrongR} as the final answer.`,
    ],
    buggyStep: 3,
    vocab_hints: ["remainder", "divisor", "smaller", "division"],
    hint: `A remainder must always be strictly smaller than the divisor (${divisor}).`,
    fixExplain: `In Step 3, stopping with remainder ${wrongR} fails because ${wrongR} ≥ ${divisor}.`,
    correctResult: `${realQ} R ${realR}.`,
  };
}

function buildSignErrorCard(rng: () => number): RookieCardTemplate {
  const a = randInt(rng, 18, 42);
  const b = randInt(rng, 7, 15);
  const paid = a + b + randInt(rng, 5, 14);
  const total = a + b;
  const change = paid - total;
  const variant = randInt(rng, 0, 1);

  if (variant === 0) {
    return {
      errorKey: "sign_error",
      problem_prompt: `You have $${paid}. You buy a game for $${a} and a book for $${b}. How much money is left?`,
      steps: [
        `First add the two items: $${a} + $${b} = $${total}.`,
        `Next, add the total to the money I started with: $${paid} + $${total} = $${paid + total}.`,
        `So I have $${paid + total} left after shopping.`,
      ],
      buggyStep: 2,
      vocab_hints: ["subtract", "change", "left", "sign"],
      hint: "When you BUY items, does your money go up or down?",
      fixExplain: `Step 2 added instead of subtracting ($${paid} + $${total} instead of $${paid} − $${total}).`,
      correctResult: `$${change} left.`,
    };
  }

  const start = randInt(rng, 12, 26);
  const drop = randInt(rng, 5, start - 3);
  return {
    errorKey: "sign_error",
    problem_prompt: `A submarine is at depth ${start} meters below sea level. It rises ${drop} meters closer to the surface. What is its new depth?`,
    steps: [
      `Rising closer to the surface means the depth number gets bigger, so I add: ${start} + ${drop} = ${start + drop}.`,
      `I check my addition: ${start} + ${drop} equals ${start + drop}.`,
      `So the submarine is now ${start + drop} meters deep.`,
    ],
    buggyStep: 1,
    vocab_hints: ["subtract", "direction", "rise", "depth"],
    hint: "Check whether rising toward the surface should make the depth number larger or smaller.",
    fixExplain: `Step 1 chose addition instead of subtraction; rising reduces depth.`,
    correctResult: `${start - drop} meters deep (${start} − ${drop}).`,
  };
}

function buildFractionUnreducedCard(rng: () => number): RookieCardTemplate {
  const basePairs: Array<[number, number]> = [
    [1, 2],
    [1, 3],
    [2, 3],
    [3, 4],
    [2, 5],
    [3, 5],
  ];
  const [n, d] = basePairs[randInt(rng, 0, basePairs.length - 1)];
  const mult = randInt(rng, 2, 4);
  const bigN = n * mult;
  const bigD = d * mult;
  const common = gcd(bigN, bigD);
  const variant = randInt(rng, 0, 1);

  if (variant === 0) {
    return {
      errorKey: "fraction_unreduced",
      problem_prompt: `Write ${bigN}/${bigD} in simplest (reduced) form.`,
      steps: [
        `Notice both ${bigN} and ${bigD} are multiples of ${common}.`,
        `Keep the fraction as ${bigN}/${bigD} because both numbers are nice integers.`,
        `Conclude that ${bigN}/${bigD} is completely simplified.`,
      ],
      buggyStep: 2,
      vocab_hints: ["reduce", "simplest form", "common factor", "fraction"],
      hint: `If both top and bottom share factor ${common}, you still need to divide them both!`,
      fixExplain: `Step 2 stopped without dividing top and bottom by ${common}.`,
      correctResult: `${n}/${d}.`,
    };
  }

  return {
    errorKey: "fraction_unreduced",
    problem_prompt: `A team won ${bigN} out of ${bigD} games. What fraction in simplest form did they win?`,
    steps: [
      `Write the win fraction as ${bigN}/${bigD}.`,
      `Check if a number divides both ${bigN} and ${bigD} evenly.`,
      `Say ${bigN}/${bigD} is already in lowest terms so no division is needed.`,
    ],
    buggyStep: 3,
    vocab_hints: ["simplest form", "common factor", "reduce", "fraction"],
    hint: `Check if every fraction is in lowest terms — can both ${bigN} and ${bigD} still be divided by ${common}?`,
    fixExplain: `Step 3 claimed ${bigN}/${bigD} was reduced, but both divide by ${common}.`,
    correctResult: `${n}/${d}.`,
  };
}

function buildPlaceValueCard(rng: () => number): RookieCardTemplate {
  const tensA = randInt(rng, 2, 5);
  const onesA = randInt(rng, 3, 8);
  const numA = tensA * 10 + onesA;
  const addTens = randInt(rng, 2, 4);
  const addOnes = randInt(rng, 1, 5);
  const numB = addTens * 10 + addOnes;
  const realSum = numA + numB;
  const wrongTensAsOnes = numA + addTens + addOnes;
  const variant = randInt(rng, 0, 1);

  if (variant === 0) {
    return {
      errorKey: "place_value",
      problem_prompt: `Compute ${numA} + ${numB}.`,
      steps: [
        `Break ${numA} into ${tensA * 10} + ${onesA}.`,
        `Treat the ${addTens} in ${numB} as ${addTens} ones instead of ${addTens * 10}, adding ${numA} + ${addTens} + ${addOnes}.`,
        `Write the total as ${wrongTensAsOnes}.`,
      ],
      buggyStep: 2,
      vocab_hints: ["tens", "ones", "place value", "regroup"],
      hint: `What is the digit ${addTens} worth in the number ${numB}?`,
      fixExplain: `Step 2 treated ${addTens} tens (${addTens * 10}) as just ${addTens} ones.`,
      correctResult: `${realSum} (${tensA * 10 + addTens * 10} + ${onesA + addOnes}).`,
    };
  }

  return {
    errorKey: "place_value",
    problem_prompt: `Add ${numA} + ${numB} using place value.`,
    steps: [
      `Line up the digits so the ${addTens} in ${numB} sits in the ones column under ${onesA}.`,
      `Add each column from right to left.`,
      `Report the sum using the misaligned columns.`,
    ],
    buggyStep: 1,
    vocab_hints: ["column", "tens", "ones", "place value"],
    hint: "Check whether the tens and ones digits are lined up in their matching place-value columns.",
    fixExplain: `Step 1 shifted the tens digit (${addTens}) into the ones column.`,
    correctResult: `${realSum}.`,
  };
}

function buildUnitPriceTrapCard(rng: () => number): RookieCardTemplate {
  const unitA = randInt(rng, 2, 3);
  const qtyA = 4;
  const priceA = unitA * qtyA;
  const unitB = unitA + 1;
  const qtyB = 6;
  const baseB = unitB * qtyB - 3;
  const feeB = 3; // totalB = unitB * qtyB -> strictly higher unit price!
  const variant = randInt(rng, 0, 1);

  if (variant === 0) {
    return {
      errorKey: "unit_price_trap",
      problem_prompt: `Pack A is ${qtyA} bars for $${priceA}. Pack B ("MEGA DEAL!") is ${qtyB} bars for $${baseB} + $${feeB} shipping. Which pack is cheaper per bar?`,
      steps: [
        `Compute Pack A: $${priceA} ÷ ${qtyA} = $${unitA} per bar.`,
        `Pick Pack B because it has a "MEGA DEAL!" sticker and a bigger box (${qtyB} bars).`,
        `Conclude Pack B must be the better deal.`,
      ],
      buggyStep: 2,
      vocab_hints: ["unit price", "shipping", "sticker", "per bar"],
      hint: "Does a big box or hype sticker guarantee a lower price per single bar?",
      fixExplain: `Step 2 trusted the sticker instead of finding ($${baseB} + $${feeB}) ÷ ${qtyB} = $${unitB}/bar.`,
      correctResult: `Pack A ($${unitA}/bar < $${unitB}/bar).`,
    };
  }

  return {
    errorKey: "unit_price_trap",
    problem_prompt: `Offer A: ${qtyA} cards for $${priceA}. Offer B: ${qtyB} cards for $${baseB} (+$${feeB} shipping). Find the cheaper price per card.`,
    steps: [
      `Ignore the "+$${feeB} shipping" footnote on Offer B so the math looks quicker.`,
      `Compare $${priceA} ÷ ${qtyA} = $${unitA} with $${baseB} ÷ ${qtyB}.`,
      `Pick the lower number from Step 2.`,
    ],
    buggyStep: 1,
    vocab_hints: ["shipping", "total cost", "unit price", "footnote"],
    hint: "Check whether every fee, including shipping at checkout, is included in the total cost.",
    fixExplain: `Step 1 skipped the +$${feeB} shipping fee, hiding Offer B's true total of $${baseB + feeB}.`,
    correctResult: `Offer A ($${unitA}/card vs $${unitB}/card).`,
  };
}

function buildBottleneckMissCard(rng: () => number): RookieCardTemplate {
  const s1 = randInt(rng, 14, 20);
  const s2 = randInt(rng, 6, 9);
  const s3 = randInt(rng, 12, 18);
  const s4 = randInt(rng, 16, 22);
  const sum = s1 + s2 + s3 + s4;
  const variant = randInt(rng, 0, 1);

  if (variant === 0) {
    return {
      errorKey: "bottleneck_miss",
      problem_prompt: `A factory line runs Wash (${s1}/min) → Fill (${s2}/min) → Cap (${s3}/min) → Pack (${s4}/min). What is max output?`,
      steps: [
        `List all 4 stage speeds: ${s1}, ${s2}, ${s3}, and ${s4} bottles/min.`,
        `Add all 4 speeds together (${s1} + ${s2} + ${s3} + ${s4} = ${sum}) for total line output.`,
        `Write ${sum} bottles/min as the factory output.`,
      ],
      buggyStep: 2,
      vocab_hints: ["bottleneck", "slowest", "throughput", "pipeline"],
      hint: "Does every bottle go through ALL 4 stages in sequence, or split across them?",
      fixExplain: `Step 2 added the stage rates instead of taking the slowest stage (${s2}/min).`,
      correctResult: `${s2} bottles/min (limited by Fill).`,
    };
  }

  return {
    errorKey: "bottleneck_miss",
    problem_prompt: `Pipeline speeds: Sort (${s1}/hr) → Weigh (${s2}/hr) → Label (${s3}/hr) → Load (${s4}/hr). Which single upgrade raises total output?`,
    steps: [
      `See that Load (${s4}/hr) is the biggest number on the line.`,
      `Upgrade Load to go even faster so packages fly off the belt.`,
      `Expect total factory output to jump higher.`,
    ],
    buggyStep: 2,
    vocab_hints: ["bottleneck", "upgrade", "slowest", "stage"],
    hint: "Making the fastest stage faster won't help if packages are stuck earlier in line!",
    fixExplain: `Step 2 upgraded Load (${s4}/hr) instead of the bottleneck Weigh (${s2}/hr).`,
    correctResult: `Upgrade Weigh (${s2}/hr).`,
  };
}

function buildLogicContradictionCard(rng: () => number): RookieCardTemplate {
  const variant = randInt(rng, 0, 1);
  if (variant === 0) {
    return {
      errorKey: "logic_contradiction",
      problem_prompt: `Rule: "If a card is a Dragon, then it is Red." Card X is Blue. Can Card X be a Dragon?`,
      steps: [
        `Read the rule carefully: every Dragon card MUST be Red.`,
        `Check Card X: it is Blue, so it is NOT Red.`,
        `Conclude Card X could still be a Dragon because maybe it's a rare Blue Dragon.`,
      ],
      buggyStep: 3,
      vocab_hints: ["rule", "contradiction", "if-then", "must"],
      hint: "Check whether every conclusion follows the 'if-then' rule with no exceptions.",
      fixExplain: `Step 3 contradicts the rule "every Dragon is Red".`,
      correctResult: `No — Card X cannot be a Dragon.`,
    };
  }

  return {
    errorKey: "logic_contradiction",
    problem_prompt: `Clue 1: Mia sits next to Leo. Clue 2: Mia is NOT in seat 1. Who could sit in seat 1?`,
    steps: [
      `Put Mia in seat 1 so she can sit right next to Leo in seat 2.`,
      `Check Clue 1: seat 1 and seat 2 are next to each other.`,
      `Lock in Mia = seat 1, Leo = seat 2.`,
    ],
    buggyStep: 1,
    vocab_hints: ["clue", "constraint", "contradiction", "rule"],
    hint: "Check whether the seating choice obeys every single clue at the same time.",
    fixExplain: `Step 1 placed Mia in seat 1, directly violating Clue 2.`,
    correctResult: `Mia cannot sit in seat 1.`,
  };
}

function buildCriticalPathSlipCard(rng: () => number): RookieCardTemplate {
  const laneA = randInt(rng, 16, 24);
  const laneB = laneA - randInt(rng, 5, 9);
  const finalStep = randInt(rng, 5, 8);
  const realTotal = laneA + finalStep;
  const wrongSum = laneA + laneB + finalStep;
  const slack = laneA - laneB;
  const delay = Math.max(2, slack - 2);
  const variant = randInt(rng, 0, 1);

  if (variant === 0) {
    return {
      errorKey: "critical_path_slip",
      problem_prompt: `Lane A (${laneA} min) and Lane B (${laneB} min) run in parallel. Then Finish (${finalStep} min) waits for both. Find total time.`,
      steps: [
        `Spot that Lane A (${laneA} min) and Lane B (${laneB} min) happen at the same time.`,
        `Add all three numbers: ${laneA} + ${laneB} + ${finalStep} = ${wrongSum} min.`,
        `Report ${wrongSum} minutes as the shortest finish time.`,
      ],
      buggyStep: 2,
      vocab_hints: ["parallel", "critical path", "longest", "minutes"],
      hint: "If Lane A and Lane B run at the SAME time, do you add them both?",
      fixExplain: `Step 2 added parallel lanes instead of taking the longest lane (${laneA} min).`,
      correctResult: `${realTotal} minutes (${laneA} + ${finalStep}).`,
    };
  }

  return {
    errorKey: "critical_path_slip",
    problem_prompt: `Lane A takes ${laneA} min and parallel Lane B takes ${laneB} min. Finish takes ${finalStep} min. Lane B gets a +${delay} min delay. New finish?`,
    steps: [
      `Notice Lane B is now ${laneB} + ${delay} = ${laneB + delay} min.`,
      `Because Lane B was delayed, add +${delay} min to the whole project: ${realTotal} + ${delay} = ${realTotal + delay} min.`,
      `Tell the team the project is now late.`,
    ],
    buggyStep: 2,
    vocab_hints: ["slack", "delay", "critical path", "parallel"],
    hint: `Compare Lane B's new time (${laneB + delay} min) against Lane A (${laneA} min)!`,
    fixExplain: `Step 2 ignored slack: ${laneB + delay} min is still shorter than Lane A (${laneA} min).`,
    correctResult: `Finish stays ${realTotal} min (on time).`,
  };
}

function buildSunkCostCard(rng: () => number): RookieCardTemplate {
  const spent = randInt(rng, 20, 40);
  const nextFee = randInt(rng, 6, 10);
  const jackpot = (nextFee - 3) * 4;
  const chaseEv = jackpot / 4;
  const variant = randInt(rng, 0, 1);

  if (variant === 0) {
    return {
      errorKey: "sunk_cost_fallacy",
      problem_prompt: `You already spent ${spent} coins trying a prize wheel (can't get them back). Next spin costs ${nextFee} coins for a 1-in-4 shot at ${jackpot} coins. Walk away or spin?`,
      steps: [
        `Count the ${spent} coins already lost as a reason you MUST keep spinning to "win them back".`,
        `Check the new spin odds: 1-in-4 chance of ${jackpot} coins averages only ${chaseEv} coins.`,
        `Pick "Keep Spinning" anyway because you already invested ${spent} coins.`,
      ],
      buggyStep: 1,
      vocab_hints: ["sunk cost", "walk away", "expected value", "past loss"],
      hint: "Can you get those already-spent coins back by spinning a losing bet?",
      fixExplain: `Step 1 fell for the sunk cost fallacy by using unrecoverable past coins (${spent}) to justify a losing bet.`,
      correctResult: `Walk Away (next spin costs ${nextFee} but averages only ${chaseEv}).`,
    };
  }

  return {
    errorKey: "sunk_cost_fallacy",
    problem_prompt: `You paid ${spent} coins for an arcade pass you already lost. Playing again costs ${nextFee} coins for a 1-in-4 shot at ${jackpot} coins. Best move?`,
    steps: [
      `Write down the cost of another try: ${nextFee} coins.`,
      `Find the average payout: ${jackpot} ÷ 4 = ${chaseEv} coins (which is less than ${nextFee}).`,
      `Play anyway because quitting now wastes the ${spent} coins you already spent.`,
    ],
    buggyStep: 3,
    vocab_hints: ["sunk cost", "walk away", "future", "expected value"],
    hint: `Past coins are already gone — check whether a future try averaging ${chaseEv} for a cost of ${nextFee} makes sense.`,
    fixExplain: `Step 3 chased the unrecoverable ${spent} coins even though Step 2 showed the next try loses money.`,
    correctResult: `Walk Away.`,
  };
}

function resolveErrorCode(
  nodeId: string,
  recentErrorCode?: ErrorCode | null,
): ErrorCode {
  if (
    recentErrorCode === "remainder_invalid" ||
    recentErrorCode === "sign_error" ||
    recentErrorCode === "fraction_unreduced" ||
    recentErrorCode === "place_value" ||
    recentErrorCode === "unit_price_trap" ||
    recentErrorCode === "bottleneck_miss" ||
    recentErrorCode === "logic_contradiction" ||
    recentErrorCode === "critical_path_slip" ||
    recentErrorCode === "sunk_cost_fallacy"
  ) {
    return recentErrorCode;
  }

  // Smart fallback by error family or nodeId
  if (recentErrorCode === "fraction_equiv") return "fraction_unreduced";
  if (recentErrorCode === "ignored_constraint") return "logic_contradiction";
  if (recentErrorCode === "logic_converse_trap" || recentErrorCode === "logic_inverse_trap") {
    return "logic_contradiction";
  }
  if (recentErrorCode === "logic_missing_constraint") return "logic_contradiction";
  if (recentErrorCode === "arithmetic_slip") {
    if (nodeId.includes("remainder")) return "remainder_invalid";
    if (nodeId.includes("fraction")) return "fraction_unreduced";
    return "place_value";
  }

  if (nodeId.includes("remainder")) return "remainder_invalid";
  if (nodeId.includes("fraction")) return "fraction_unreduced";
  if (nodeId.includes("unit-price")) return "unit_price_trap";
  if (nodeId.includes("bottleneck")) return "bottleneck_miss";
  if (nodeId.includes("critical-path")) return "critical_path_slip";
  if (nodeId.includes("expected-value") || nodeId.includes("sunk")) return "sunk_cost_fallacy";
  if (
    nodeId.includes("logic") ||
    nodeId.includes("rule") ||
    nodeId.includes("truth") ||
    nodeId.includes("venn") ||
    nodeId.includes("constraint") ||
    nodeId.includes("feed") ||
    nodeId.includes("chart-detective")
  ) {
    return "logic_contradiction";
  }
  if (nodeId.includes("money") || nodeId.includes("sub") || nodeId.includes("balance")) {
    return "sign_error";
  }
  return "place_value";
}

export function generateRookieBotCard(
  nodeId: string,
  cardSeed: string,
  recentErrorCode?: ErrorCode | null,
): GeneratorOutput {
  const rng = createRng(`${nodeId}:${cardSeed}:${recentErrorCode ?? "default"}`);
  const targetError = resolveErrorCode(nodeId, recentErrorCode);

  let card: RookieCardTemplate;
  switch (targetError) {
    case "remainder_invalid":
      card = buildRemainderCard(rng);
      break;
    case "sign_error":
      card = buildSignErrorCard(rng);
      break;
    case "fraction_unreduced":
      card = buildFractionUnreducedCard(rng);
      break;
    case "unit_price_trap":
      card = buildUnitPriceTrapCard(rng);
      break;
    case "bottleneck_miss":
      card = buildBottleneckMissCard(rng);
      break;
    case "logic_contradiction":
      card = buildLogicContradictionCard(rng);
      break;
    case "critical_path_slip":
      card = buildCriticalPathSlipCard(rng);
      break;
    case "sunk_cost_fallacy":
      card = buildSunkCostCard(rng);
      break;
    case "place_value":
    default:
      card = buildPlaceValueCard(rng);
      break;
  }

  const buggyStepLabel = `Step ${card.buggyStep}`;
  const choices = ["Step 1", "Step 2", "Step 3"];

  return {
    node_id: nodeId,
    card_seed: cardSeed,
    prompt: `Rookie Bot made exactly ONE mistake below. Which step has the bug?`,
    widget: {
      kind: "rookie_bot",
      problem_prompt: card.problem_prompt,
      rookie_steps: card.steps.map((text, idx) => ({
        step_num: idx + 1,
        text,
      })),
      choices,
      prompt: "Read all 3 steps like a detective and tap the step with the real mistake.",
    },
    answer: { kind: "choice", value: buggyStepLabel },
    vocab_hints: card.vocab_hints,
    static_hints: {
      [card.errorKey]: card.hint,
      logic_contradiction: card.hint,
      default: card.hint,
    },
    walkthrough_steps: [
      `Spot the bug in ${buggyStepLabel}.`,
      card.fixExplain,
      `Corrected result: ${card.correctResult}`,
    ],
  };
}
