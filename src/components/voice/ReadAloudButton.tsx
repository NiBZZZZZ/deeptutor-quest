"use client";

import { useEffect, useRef, useState } from "react";

const PREFERRED_VOICE_NAMES = [
  "Samantha",
  "Google US English",
  "Microsoft Aria",
  "Karen",
];

function selectPreferredVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length === 0) return null;

  for (const preferred of PREFERRED_VOICE_NAMES) {
    const match = voices.find((v) =>
      v.name.toLowerCase().includes(preferred.toLowerCase()),
    );
    if (match) return match;
  }

  return (
    voices.find((v) => v.lang.toLowerCase() === "en-us") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en-us")) ??
    null
  );
}

export function ReadAloudButton({
  text,
  label = "Read Aloud",
  autoPlay = false,
  defaultRate = 1,
}: {
  text: string;
  label?: string;
  autoPlay?: boolean;
  defaultRate?: number;
}) {
  const normalizedDefault: 0.8 | 1 = defaultRate <= 0.85 ? 0.8 : 1;
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState<0.8 | 1>(normalizedDefault);
  const rateRef = useRef<0.8 | 1>(normalizedDefault);

  useEffect(() => {
    rateRef.current = normalizedDefault;
    setRate(normalizedDefault);
  }, [normalizedDefault]);

  useEffect(() => {
    const isSupported = typeof window !== "undefined" && "speechSynthesis" in window;
    setSupported(isSupported);
    if (!isSupported) return;

    // Warm up voice list in browsers that load voices asynchronously.
    window.speechSynthesis.getVoices();
    const handleVoicesChanged = () => {
      window.speechSynthesis.getVoices();
    };
    window.speechSynthesis.addEventListener?.("voiceschanged", handleVoicesChanged);

    setSpeaking(false);

    if (autoPlay && text.trim()) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        const voice = selectPreferredVoice();
        if (voice) utterance.voice = voice;
        utterance.lang = "en-US";
        utterance.rate = rateRef.current;
        utterance.onstart = () => setSpeaking(true);
        utterance.onend = () => setSpeaking(false);
        utterance.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utterance);
      } catch {
        // Silently ignore browser autoplay restrictions without console noise.
        setSpeaking(false);
      }
    }

    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", handleVoicesChanged);
      window.speechSynthesis.cancel();
    };
  }, [text, autoPlay]);

  if (!supported || !text.trim()) return null;

  function speakText(nextRate: 0.8 | 1) {
    window.speechSynthesis.cancel();
    setSpeaking(false);
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = selectPreferredVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = "en-US";
    utterance.rate = nextRate;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function handleToggle() {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    speakText(rate);
  }

  function handleSpeedToggle() {
    const nextRate: 0.8 | 1 = rate === 1 ? 0.8 : 1;
    rateRef.current = nextRate;
    setRate(nextRate);
    if (speaking && typeof window !== "undefined" && "speechSynthesis" in window) {
      speakText(nextRate);
    }
  }

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={handleToggle}
        className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span aria-hidden="true">{speaking ? "⏹" : "🔊"}</span>
        {speaking ? "Stop" : label}
      </button>
      <button
        type="button"
        onClick={handleSpeedToggle}
        aria-label={`Reading speed ${rate}x. Click to switch to ${rate === 1 ? "0.8x" : "1x"}`}
        className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold tabular-nums text-slate-600 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        {rate === 1 ? "1x" : "0.8x"}
      </button>
    </div>
  );
}
