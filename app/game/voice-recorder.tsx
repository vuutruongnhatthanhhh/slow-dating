"use client";

import { Mic, RotateCcw, Square, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import LetterVoice from "../letter-voice";
import { maxVoiceSeconds, voiceTime } from "../letters";
import { useHushMusic } from "../music";

export type RecordedVoice = { blob: Blob; url: string; durationMs: number };

// AAC in MP4 plays in every browser, so it is preferred where the browser can record it.
const formats = ["audio/mp4;codecs=mp4a.40.2", "audio/mp4", "audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus"];
const limit = maxVoiceSeconds * 1000;

export default function VoiceRecorder({ voice, onChange, onRecordingChange, disabled }: {
  voice: RecordedVoice | null;
  onChange: (voice: RecordedVoice | null) => void;
  onRecordingChange: (recording: boolean) => void;
  disabled: boolean;
}) {
  const [state, setState] = useState<"idle" | "starting" | "recording">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState("");
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const ticker = useRef<ReturnType<typeof setInterval> | null>(null);
  // Set when the form closes mid-recording, so the unfinished take is thrown away.
  const discard = useRef(false);
  const hush = useHushMusic();
  const callbacks = useRef({ onChange, onRecordingChange });
  callbacks.current = { onChange, onRecordingChange };

  useEffect(() => () => {
    discard.current = true;
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
    stream.current?.getTracks().forEach((track) => track.stop());
    if (ticker.current) clearInterval(ticker.current);
  }, []);

  async function start() {
    setError("");
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setError("Trình duyệt này chưa hỗ trợ thu âm.");
      return;
    }
    setState("starting");
    let input: MediaStream;
    try {
      input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (problem) {
      setState("idle");
      setError(problem instanceof DOMException && problem.name === "NotAllowedError"
        ? "Bạn cho phép trang dùng micro để thu giọng nhé."
        : "Chưa mở được micro. Bạn kiểm tra lại thiết bị nhé.");
      return;
    }
    if (discard.current) {
      input.getTracks().forEach((track) => track.stop());
      return;
    }
    stream.current = input;
    const mimeType = formats.find((format) => MediaRecorder.isTypeSupported(format));
    const take = new MediaRecorder(input, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 64000 });
    const chunks: Blob[] = [];
    let startedAt = 0;
    take.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    take.onstop = () => {
      const durationMs = Math.min(limit, performance.now() - startedAt);
      input.getTracks().forEach((track) => track.stop());
      stream.current = null;
      recorder.current = null;
      if (ticker.current) clearInterval(ticker.current);
      ticker.current = null;
      hush(false);
      if (discard.current) return;
      setState("idle");
      callbacks.current.onRecordingChange(false);
      if (durationMs < 1000) {
        setError("Bản ghi ngắn quá. Bạn giữ lâu hơn một chút nhé.");
        return;
      }
      const blob = new Blob(chunks, { type: take.mimeType || mimeType || "audio/webm" });
      callbacks.current.onChange({ blob, url: URL.createObjectURL(blob), durationMs });
    };
    // The music would end up in the recording.
    hush(true);
    take.start();
    startedAt = performance.now();
    recorder.current = take;
    setElapsed(0);
    setState("recording");
    callbacks.current.onRecordingChange(true);
    ticker.current = setInterval(() => {
      const now = performance.now() - startedAt;
      setElapsed(now);
      if (now >= limit && take.state !== "inactive") take.stop();
    }, 200);
  }

  function stop() {
    if (recorder.current && recorder.current.state !== "inactive") recorder.current.stop();
  }

  function remove() {
    if (voice) URL.revokeObjectURL(voice.url);
    onChange(null);
  }

  if (state === "recording") {
    return (
      <div className="compose-voice recording" role="status">
        <span className="recording-dot" aria-hidden="true" />
        <span className="compose-voice-label">Đang thu <b>{voiceTime(elapsed)}</b> / {voiceTime(limit)}</span>
        <button type="button" className="button button-danger compose-voice-stop" onClick={stop}>
          <Square size={13} fill="currentColor" aria-hidden="true" /> Dừng
        </button>
      </div>
    );
  }

  if (voice) {
    return (
      <div className="compose-voice recorded">
        <LetterVoice voice={{ url: voice.url, durationMs: voice.durationMs }} />
        <div className="compose-voice-tools">
          <button type="button" className="icon-button" onClick={() => { remove(); void start(); }} disabled={disabled}
            aria-label="Thu lại" title="Thu lại"><RotateCcw size={16} aria-hidden="true" /></button>
          <button type="button" className="icon-button" onClick={remove} disabled={disabled}
            aria-label="Xóa bản ghi" title="Xóa bản ghi"><Trash2 size={16} aria-hidden="true" /></button>
        </div>
      </div>
    );
  }

  return (
    <div className="compose-voice">
      <button type="button" className="compose-voice-start" onClick={() => void start()} disabled={disabled || state === "starting"}>
        <Mic size={18} aria-hidden="true" />
        <span>{state === "starting" ? "Đang mở micro…" : "Thu giọng nói"}</span>
        <small>tối đa {maxVoiceSeconds / 60} phút</small>
      </button>
      {error && <p className="form-error" role="alert">{error}</p>}
    </div>
  );
}
