import type { WidgetPayload } from "@/lib/types";

export const WIDGETS_THAT_RENDER_OWN_PROMPT = new Set<WidgetPayload["kind"]>([
  "number_line_bar",
  "fraction_remainder",
  "ten_frame",
  "coordinate_plotter",
  "code_trace_debugger",
  "data_distribution_lab",
]);

export function getExtraWrittenWidgetPrompt(
  cardPrompt: string | undefined,
  widget: WidgetPayload | undefined,
): string | null {
  if (!widget || WIDGETS_THAT_RENDER_OWN_PROMPT.has(widget.kind)) {
    return null;
  }
  if (!("prompt" in widget) || typeof widget.prompt !== "string") {
    return null;
  }
  const widgetPrompt = widget.prompt.trim();
  const basePrompt = (cardPrompt ?? "").trim();
  if (!widgetPrompt || basePrompt.includes(widgetPrompt)) {
    return null;
  }
  return widgetPrompt;
}

export function sanitizePublicWidget(widget: WidgetPayload): WidgetPayload {
  if (widget.kind === "variable_lab") {
    const { winning_var_id: _hiddenWin, ...rest } = widget as WidgetPayload & {
      winning_var_id?: unknown;
    };
    void _hiddenWin;
    return rest as WidgetPayload;
  }
  // Keep trust_arena bot_rules intact because TrustArenaWidget needs it for client duel rounds.
  if (widget.kind !== "number_line_bar") return widget;
  let next = widget;
  if (widget.hide_max_label) {
    next = { ...next, max: widget.min + 100 };
  }
  if (
    widget.hidden_segment_index !== undefined &&
    widget.hidden_segment_index >= 0 &&
    widget.hidden_segment_index < widget.segments.length
  ) {
    const visible = widget.segments.filter(
      (_, i) => i !== widget.hidden_segment_index,
    );
    const placeholder =
      visible.length > 0
        ? Math.max(
            1,
            Math.round(visible.reduce((acc, val) => acc + val, 0) / visible.length),
          )
        : 1;
    next = {
      ...next,
      segments: widget.segments.map((val, i) =>
        i === widget.hidden_segment_index ? placeholder : val,
      ),
    };
  }
  return next;
}

function widgetHasChoices(widget: WidgetPayload | undefined): boolean {
  if (!widget) return false;
  return (
    "choices" in widget &&
    Array.isArray(widget.choices) &&
    widget.choices.length > 0
  );
}

export function widgetHasDedicatedInput(widget: WidgetPayload | undefined): boolean {
  if (!widget) return false;
  const wKind = widget.kind;
  return Boolean(
    wKind === "fraction_remainder" ||
      wKind === "logic_grid" ||
      wKind === "robot_grid" ||
      wKind === "rule_cards" ||
      wKind === "truth_island" ||
      wKind === "venn_logic" ||
      wKind === "odds_compare" ||
      wKind === "constraint_forge" ||
      wKind === "rookie_bot" ||
      wKind === "fermi_builder" ||
      wKind === "cube_net" ||
      wKind === "switch_track" ||
      wKind === "radar_mines" ||
      wKind === "logic_circuit" ||
      wKind === "trust_arena" ||
      wKind === "variable_lab" ||
      (widget.kind === "binary_beacon" && widget.mode === "parity_glitch") ||
      (widget.kind === "real_world_card" &&
        (widget.variant === "deal_compare" ||
          widget.variant === "growth_race" ||
          widget.variant === "sneaky_chart" ||
          widget.variant === "feed_sim") &&
        widgetHasChoices(widget)) ||
      ((wKind === "pipeline_flow" ||
        wKind === "task_dag" ||
        wKind === "ten_frame" ||
        wKind === "coordinate_plotter" ||
        wKind === "code_trace_debugger" ||
        wKind === "data_distribution_lab") &&
        widgetHasChoices(widget)),
  );
}

export function widgetIsTapOnly(widget: WidgetPayload | undefined): boolean {
  if (!widget) return false;
  const wKind = widget.kind;
  if (wKind === "fraction_remainder") return false;
  return widgetHasDedicatedInput(widget);
}

export function isFiniteChoiceCard(
  card: {
    track?: "A" | "B";
    card_mode?: string;
    widget?: WidgetPayload;
    card?: { rung?: 1 | 2 | 3; card_mode?: string };
  } | null,
  steelmanCleared = false,
): boolean {
  if (!card) return false;
  if (card.track === "B") {
    const mode = card.card?.card_mode ?? card.card_mode;
    const rung = card.card?.rung;
    return Boolean(
      rung === 1 ||
        mode === "tap_sentence" ||
        mode === "source_check" ||
        mode === "weasel_xray" ||
        mode === "stamp_sort" ||
        (mode === "debate_spar" && !steelmanCleared),
    );
  }
  const w = card.widget;
  if (!w) return false;
  if (
    w.kind === "odds_compare" ||
    w.kind === "rule_cards" ||
    w.kind === "truth_island" ||
    w.kind === "venn_logic" ||
    w.kind === "rookie_bot" ||
    w.kind === "cube_net" ||
    w.kind === "logic_circuit" ||
    (w.kind === "binary_beacon" && w.mode === "parity_glitch")
  ) {
    return true;
  }
  if (
    w.kind === "real_world_card" &&
    (w.variant === "deal_compare" ||
      w.variant === "growth_race" ||
      w.variant === "sneaky_chart" ||
      w.variant === "feed_sim") &&
    widgetHasChoices(w)
  ) {
    return true;
  }
  if (
    (w.kind === "logic_grid" ||
      w.kind === "variable_lab" ||
      w.kind === "pipeline_flow" ||
      w.kind === "task_dag" ||
      w.kind === "ten_frame" ||
      w.kind === "coordinate_plotter" ||
      w.kind === "code_trace_debugger" ||
      w.kind === "data_distribution_lab") &&
    widgetHasChoices(w)
  ) {
    return true;
  }
  return false;
}
