import type { TrackBCard, WidgetPayload } from "@/lib/types";

export function buildCardReadAloudText(input: {
  track: "A" | "B";
  prompt?: string;
  widget?: WidgetPayload;
  card?: TrackBCard;
}): string {
  if (input.track === "A") {
    const basePrompt = (input.prompt ?? "").trim();
    const parts: string[] = basePrompt ? [basePrompt] : [];
    const widget = input.widget;

    if (widget?.kind === "logic_grid" && widget.clues.length > 0) {
      parts.push(`Clues: ${widget.clues.join(" ")}`);
    }

    if (widget?.kind === "rookie_bot" && widget.problem_prompt?.trim()) {
      const problemPrompt = widget.problem_prompt.trim();
      if (!basePrompt.includes(problemPrompt)) {
        parts.push(problemPrompt);
      }
    }

    if (
      widget &&
      "prompt" in widget &&
      typeof widget.prompt === "string"
    ) {
      const widgetPrompt = widget.prompt.trim();
      if (widgetPrompt && !basePrompt.includes(widgetPrompt)) {
        parts.push(widgetPrompt);
      }
    }

    return parts.join(" ").replace(/\s+/g, " ").trim();
  }

  const card = input.card;
  if (!card) {
    return (input.prompt ?? "").replace(/\s+/g, " ").trim();
  }

  let text = "";
  if (card.card_mode === "source_check" && card.source_log?.length) {
    text = `Verified Field Log. ${card.source_log.join(" ")} AI Summary. ${card.passage} ${card.prompt}`;
  } else if (card.card_mode === "stamp_sort" && card.statements?.length) {
    const statementsText = card.statements
      .map((s, i) => `Statement ${i + 1}: ${s.text}`)
      .join(" ");
    text = `${card.passage} ${card.prompt} ${statementsText}`;
  } else {
    text = `${card.passage} ${card.prompt}`;
  }

  return text.replace(/\s+/g, " ").trim();
}
