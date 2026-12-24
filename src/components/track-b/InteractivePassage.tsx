"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { lookupGlossaryWord } from "@/curriculum/glossary";

interface GlossaryEntry {
  term: string;
  definition: string;
}

export function InteractivePassage({ passage }: { passage: string }) {
  const [selected, setSelected] = useState<GlossaryEntry | null>(null);
  const [speechSupported, setSpeechSupported] = useState(false);
  const spokeGlossaryRef = useRef(false);

  useEffect(() => {
    setSpeechSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (
        spokeGlossaryRef.current &&
        typeof window !== "undefined" &&
        "speechSynthesis" in window
      ) {
        window.speechSynthesis.cancel();
        spokeGlossaryRef.current = false;
      }
    };
  }, []);

  useEffect(() => {
    setSelected(null);
  }, [passage]);

  const tokens = useMemo(
    () => passage.split(/([A-Za-z]+(?:[-'][A-Za-z]+)*)/),
    [passage],
  );

  function handleHear(entry: GlossaryEntry) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(`${entry.term}. ${entry.definition}`);
    utterance.rate = 0.95;
    utterance.onend = () => {
      spokeGlossaryRef.current = false;
    };
    utterance.onerror = () => {
      spokeGlossaryRef.current = false;
    };
    spokeGlossaryRef.current = true;
    window.speechSynthesis.speak(utterance);
  }

  function handleClose() {
    if (
      spokeGlossaryRef.current &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
      spokeGlossaryRef.current = false;
    }
    setSelected(null);
  }

  return (
    <div className="space-y-3">
      <p className="text-base leading-relaxed text-slate-900 sm:text-[17px]">
        {tokens.map((token, idx) => {
          if (!token) return null;
          const entry = /[A-Za-z]/.test(token) ? lookupGlossaryWord(token) : null;
          if (!entry) {
            return <span key={idx}>{token}</span>;
          }
          const isActive =
            selected?.term.toLowerCase() === entry.term.toLowerCase();
          return (
            <button
              key={idx}
              type="button"
              onClick={() => setSelected(isActive ? null : entry)}
              aria-expanded={isActive}
              className={`inline cursor-pointer rounded-sm px-0.5 font-medium underline decoration-indigo-500 decoration-dotted decoration-2 underline-offset-4 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isActive
                  ? "bg-indigo-100 text-indigo-900"
                  : "text-indigo-800 hover:bg-indigo-50"
              }`}
            >
              {token}
            </button>
          );
        })}
      </p>

      {selected && (
        <div
          role="region"
          aria-label={`Definition of ${selected.term}`}
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-sm"
        >
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="font-extrabold text-indigo-950">{selected.term}</p>
            <p className="leading-snug text-indigo-900">{selected.definition}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {speechSupported && (
              <button
                type="button"
                onClick={() => handleHear(selected)}
                className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-indigo-300 bg-white px-2.5 py-1 text-xs font-bold text-indigo-800 hover:bg-indigo-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              >
                <span aria-hidden="true">🔊</span>
                Hear
              </button>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close definition"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-indigo-200 bg-white px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            >
              ✕
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
