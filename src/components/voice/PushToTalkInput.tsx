"use client";

import { useEffect, useRef, useState } from "react";
import type { InputMode } from "@/lib/types";

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{ 0: { transcript: string } }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  onresult: ((ev: SpeechRecognitionResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

export function PushToTalkInput({
  nodeId,
  sessionId,
  onSend,
}: {
  nodeId: string;
  sessionId?: string | null;
  onSend: (transcript: string, mode: InputMode) => void;
}) {
  const [recording, setRecording] = useState(false);
  const [loading, setLoading] = useState(false);
  const [words, setWords] = useState<string[] | null>(null);
  const [mode, setMode] = useState<InputMode>("stt_batch");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function clearRecordingTimeout() {
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  }

  useEffect(() => {
    return () => {
      clearRecordingTimeout();
      try {
        recognitionRef.current?.stop();
      } catch {
        // Ignore already-stopped recognition
      }
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.stop();
      }
    };
  }, []);

  function startBrowserFallback() {
    const ctor = (
      window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      }
    ).SpeechRecognition ??
      (
        window as unknown as {
          webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
        }
      ).webkitSpeechRecognition;

    if (!ctor) {
      setStatus("Voice fallback unavailable on this browser. Please type your answer.");
      return;
    }

    const recognition = new ctor();
    recognitionRef.current = recognition;
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    setMode("stt_browser");
    setRecording(true);
    setStatus("Listening (browser fallback)...");

    recognition.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript?.trim() ?? "";
      setWords(text ? text.split(/\s+/) : []);
      setStatus(null);
    };
    recognition.onerror = () => {
      setStatus("Could not hear clearly. Try again or type.");
    };
    recognition.onend = () => {
      setRecording(false);
    };
    recognition.start();
  }

  async function startRecording() {
    setStatus(null);
    setWords(null);
    setEditingIndex(null);

    if (typeof MediaRecorder === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      startBrowserFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        clearRecordingTimeout();
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (blob.size > 2 * 1024 * 1024) {
          setStatus("Recording was too long (max 45s / 2 MB). Please try a shorter answer.");
          return;
        }

        setLoading(true);
        try {
          const form = new FormData();
          form.append("audio", blob, "answer.webm");
          form.append("node_id", nodeId);
          if (sessionId) {
            form.append("session_id", sessionId);
          }
          const res = await fetch("/api/tutor/stt", { method: "POST", body: form });
          const data = (await res.json()) as {
            transcript?: string;
            cap_reached?: boolean;
            fallback?: string;
          };

          if (data.cap_reached || data.fallback === "browser_stt") {
            setStatus("Using browser voice fallback.");
            startBrowserFallback();
            return;
          }

          const transcript = (data.transcript ?? "").trim();
          setMode("stt_batch");
          setWords(transcript ? transcript.split(/\s+/) : []);
        } catch {
          setStatus("Voice upload failed. Switching to browser fallback.");
          startBrowserFallback();
        } finally {
          setLoading(false);
        }
      };

      recorder.start();
      setRecording(true);
      clearRecordingTimeout();
      timeoutRef.current = setTimeout(() => {
        timeoutRef.current = null;
        if (recorderRef.current?.state === "recording") {
          recorderRef.current.stop();
          setRecording(false);
        }
      }, 45_000);
    } catch {
      startBrowserFallback();
    }
  }

  function stopRecording() {
    clearRecordingTimeout();
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore already-stopped recognition
    }
    setRecording(false);
  }

  function handleSend() {
    if (!words || words.length === 0) return;
    onSend(words.join(" "), mode);
    setWords(null);
    setEditingIndex(null);
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={recording ? stopRecording : startRecording}
          className={`min-h-12 rounded-xl px-5 py-2.5 text-sm font-bold text-white transition ${
            recording
              ? "bg-rose-600 hover:bg-rose-700"
              : "bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-400"
          }`}
        >
          {loading ? "Transcribing..." : recording ? "Stop Recording" : "Speak Answer"}
        </button>
        {status && <p className="text-xs text-slate-600">{status}</p>}
      </div>

      {words && words.length > 0 && (
        <div className="space-y-3 rounded-xl border border-indigo-100 bg-white p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Tap any word to fix it, then press Send
          </p>
          <div className="flex flex-wrap gap-2">
            {words.map((word, idx) =>
              editingIndex === idx ? (
                <input
                  key={`${idx}-edit`}
                  type="text"
                  autoFocus
                  value={word}
                  onChange={(e) => {
                    const next = [...words];
                    next[idx] = e.target.value;
                    setWords(next);
                  }}
                  onBlur={() => setEditingIndex(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") setEditingIndex(null);
                  }}
                  className="min-h-11 w-28 rounded-lg border border-indigo-400 px-2 py-1 text-base"
                />
              ) : (
                <button
                  key={`${idx}-${word}`}
                  type="button"
                  onClick={() => setEditingIndex(idx)}
                  className="min-h-11 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm hover:border-indigo-300 hover:bg-indigo-50"
                >
                  {word}
                </button>
              ),
            )}
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={handleSend}
              className="min-h-12 flex-1 rounded-xl bg-emerald-600 px-4 py-2 text-base font-bold text-white hover:bg-emerald-700"
            >
              Send
            </button>
            <button
              type="button"
              onClick={() => {
                setWords(null);
                setEditingIndex(null);
              }}
              className="min-h-12 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2 text-base font-bold text-slate-700 hover:bg-slate-100"
            >
              Re-record
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
