"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PREFERRED_VOICE_NAMES = [
  "Samantha",
  "Google US English",
  "Microsoft Aria",
  "Karen",
];

const MAX_CLIENT_CACHE = 50;
const clientAudioCache = new Map<string, string>();
let activeStopFn: (() => void) | null = null;

function getCachedAudioUrl(key: string): string | null {
  const hit = clientAudioCache.get(key);
  if (!hit) return null;
  clientAudioCache.delete(key);
  clientAudioCache.set(key, hit);
  return hit;
}

function setCachedAudioUrl(key: string, url: string): void {
  if (clientAudioCache.has(key)) {
    const old = clientAudioCache.get(key);
    if (old && old !== url) URL.revokeObjectURL(old);
    clientAudioCache.delete(key);
  } else if (clientAudioCache.size >= MAX_CLIENT_CACHE) {
    const oldestKey = clientAudioCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestUrl = clientAudioCache.get(oldestKey);
      if (oldestUrl) URL.revokeObjectURL(oldestUrl);
      clientAudioCache.delete(oldestKey);
    }
  }
  clientAudioCache.set(key, url);
}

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
  const [loading, setLoading] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [rate, setRate] = useState<0.8 | 1>(normalizedDefault);

  const rateRef = useRef<0.8 | 1>(normalizedDefault);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const spokeBrowserRef = useRef(false);

  useEffect(() => {
    rateRef.current = normalizedDefault;
    setRate(normalizedDefault);
  }, [normalizedDefault]);

  const stopOwnPlayback = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.onplay = null;
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (
      spokeBrowserRef.current &&
      typeof window !== "undefined" &&
      "speechSynthesis" in window
    ) {
      window.speechSynthesis.cancel();
      spokeBrowserRef.current = false;
    }
    setLoading(false);
    setSpeaking(false);
  }, []);

  const speakWithBrowser = useCallback(
    (sourceText: string, nextRate: 0.8 | 1) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        setLoading(false);
        setSpeaking(false);
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(sourceText);
        const voice = selectPreferredVoice();
        if (voice) utterance.voice = voice;
        utterance.lang = "en-US";
        utterance.rate = nextRate;
        utterance.onstart = () => {
          spokeBrowserRef.current = true;
          setLoading(false);
          setSpeaking(true);
        };
        utterance.onend = () => {
          spokeBrowserRef.current = false;
          setSpeaking(false);
        };
        utterance.onerror = () => {
          spokeBrowserRef.current = false;
          setLoading(false);
          setSpeaking(false);
        };
        spokeBrowserRef.current = true;
        window.speechSynthesis.speak(utterance);
      } catch {
        spokeBrowserRef.current = false;
        setLoading(false);
        setSpeaking(false);
      }
    },
    [],
  );

  const playAudioUrl = useCallback(
    (url: string, nextRate: 0.8 | 1) => {
      const audio = new Audio(url);
      audio.playbackRate = nextRate;
      audioRef.current = audio;

      audio.onplay = () => {
        setLoading(false);
        setSpeaking(true);
      };
      audio.onended = () => {
        setSpeaking(false);
        if (audioRef.current === audio) audioRef.current = null;
      };
      audio.onerror = () => {
        setLoading(false);
        setSpeaking(false);
        if (audioRef.current === audio) audioRef.current = null;
      };

      audio.play().catch(() => {
        setLoading(false);
        setSpeaking(false);
        if (audioRef.current === audio) audioRef.current = null;
      });
    },
    [],
  );

  const playDeepgramOrFallback = useCallback(
    async (sourceText: string, nextRate: 0.8 | 1) => {
      const trimmed = sourceText.trim();
      if (!trimmed) return;

      if (activeStopFn && activeStopFn !== stopOwnPlayback) {
        activeStopFn();
      }
      stopOwnPlayback();
      activeStopFn = stopOwnPlayback;

      const cachedUrl = getCachedAudioUrl(trimmed);
      if (cachedUrl) {
        playAudioUrl(cachedUrl, nextRate);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      setLoading(true);

      try {
        const res = await fetch("/api/tutor/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: trimmed }),
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        const contentType = res.headers.get("content-type") || "";
        if (res.ok && contentType.startsWith("audio/")) {
          const blob = await res.blob();
          if (controller.signal.aborted) return;
          const url = URL.createObjectURL(blob);
          setCachedAudioUrl(trimmed, url);
          abortRef.current = null;
          playAudioUrl(url, nextRate);
          return;
        }

        abortRef.current = null;
        speakWithBrowser(trimmed, nextRate);
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === "AbortError") return;
        abortRef.current = null;
        speakWithBrowser(trimmed, nextRate);
      }
    },
    [playAudioUrl, speakWithBrowser, stopOwnPlayback],
  );

  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.getVoices();
    }

    if (autoPlay && text.trim()) {
      void playDeepgramOrFallback(text, rateRef.current);
    }

    return () => {
      stopOwnPlayback();
      if (activeStopFn === stopOwnPlayback) {
        activeStopFn = null;
      }
    };
  }, [text, autoPlay, playDeepgramOrFallback, stopOwnPlayback]);

  if (!text.trim()) return null;

  function handleToggle() {
    if (speaking || loading) {
      stopOwnPlayback();
      return;
    }
    void playDeepgramOrFallback(text, rate);
  }

  function handleSpeedToggle() {
    const nextRate: 0.8 | 1 = rate === 1 ? 0.8 : 1;
    rateRef.current = nextRate;
    setRate(nextRate);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate;
    } else if (speaking && spokeBrowserRef.current) {
      speakWithBrowser(text.trim(), nextRate);
    }
  }

  return (
    <div className="inline-flex items-center gap-1">
      <button
        type="button"
        onClick={handleToggle}
        className="inline-flex min-h-11 items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <span aria-hidden="true">{loading ? "⏳" : speaking ? "⏹" : "🔊"}</span>
        {loading ? "Loading..." : speaking ? "Stop" : label}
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
