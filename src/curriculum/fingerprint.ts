import { createHash } from "node:crypto";
import type { GeneratorOutput, TrackBCard } from "@/lib/types";

function normalizeText(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

function shortHash(input: string): string {
  return createHash("sha256").update(input).digest("hex").slice(0, 16);
}

/**
 * Computes a deterministic 16-char semantic fingerprint for a Track A card.
 * Two different card_seeds that produce the exact same underlying puzzle
 * yield the same fingerprint so per-child seen tracking prevents repeats.
 */
export function fingerprintTrackACard(out: GeneratorOutput): string {
  const w = out.widget;
  const parts: string[] = [out.node_id, normalizeText(out.prompt), normalizeText(out.answer.value)];

  switch (w.kind) {
    case "fermi_builder":
      parts.push("fermi", normalizeText(w.scenario));
      break;
    case "code_trace_debugger":
      parts.push("code", w.mode, w.lines.map(normalizeText).join("|"));
      break;
    case "trust_arena":
      parts.push("trust", w.mode, normalizeText(w.visible_bot_name ?? ""), String(w.noise_pct ?? 0));
      break;
    case "variable_lab":
      parts.push("vlab", w.theme, w.mode, w.target_variable);
      break;
    case "logic_circuit":
      parts.push(
        "circuit",
        w.mode,
        String(w.target_output),
        w.gates.map((g) => `${g.id}:${g.op}:${g.in_ids.join(",")}`).join(";"),
        w.inputs.map((i) => `${i.id}:${i.value}:${i.locked ? 1 : 0}`).join(";"),
      );
      break;
    case "ten_frame":
      parts.push(
        "ten",
        w.mode,
        String(w.target ?? ""),
        String(w.filled ?? ""),
        String(w.tens ?? ""),
        String(w.ones ?? ""),
        (w.pattern_items ?? []).join(","),
      );
      break;
    case "real_world_card":
      parts.push("rw", w.variant, normalizeText(w.title ?? ""), normalizeText(w.prompt ?? ""));
      break;
    case "rookie_bot":
      parts.push(
        "rookie",
        normalizeText(w.problem_prompt ?? ""),
        w.rookie_steps.map((s) => `${s.step_num}:${normalizeText(s.text)}`).join("|"),
      );
      break;
    case "rule_cards":
      parts.push("rule", normalizeText(w.rule_text));
      break;
    case "truth_island":
      parts.push(
        "truth",
        w.characters.map((s) => `${normalizeText(s.name)}:${normalizeText(s.quote)}`).join("|"),
      );
      break;
    case "venn_logic":
      parts.push("venn", normalizeText(w.left_label), normalizeText(w.right_label), normalizeText(w.prompt));
      break;
    case "data_distribution_lab":
      parts.push("dist", w.mode, normalizeText(w.title), (w.values ?? []).join(","));
      break;
    case "robot_grid":
      parts.push(
        "robot",
        `${w.start.row},${w.start.col}:${w.start.dir}`,
        w.goal ? `${w.goal.row},${w.goal.col}` : "no-goal",
        (w.commands ?? []).join(","),
      );
      break;
    default:
      break;
  }

  return `fp:${shortHash(parts.join("||"))}`;
}

export function fingerprintTrackBCard(card: Pick<TrackBCard, "card_seed">): string {
  return card.card_seed;
}
