"use client";

import { LoaderCircle, Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { voiceTime, type LetterVoiceClip } from "./letters";
import { useHushMusic } from "./music";

// Only one recording plays at a time across the page.
let current: HTMLAudioElement | null = null;

export default function LetterVoice({ voice }: { voice?: LetterVoiceClip }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [state, setState] = useState<"idle" | "loading" | "playing" | "paused">("idle");
  const [position, setPosition] = useState(0);
  const [failed, setFailed] = useState(false);
  const hush = useHushMusic();
  const hushed = useRef(false);

  function quiet(on: boolean) {
    if (hushed.current === on) return;
    hushed.current = on;
    hush(on);
  }

  useEffect(() => () => {
    audio.current?.pause();
    if (hushed.current) hush(false);
  }, [hush]);

  if (!voice) return null;
  const duration = voice.durationMs;

  function toggle() {
    const element = audio.current;
    if (!element) return;
    if (state === "playing" || state === "loading") {
      element.pause();
      return;
    }
    if (current && current !== element) current.pause();
    current = element;
    setFailed(false);
    setState("loading");
    quiet(true);
    element.play().catch(() => {
      setFailed(true);
      setState("idle");
      quiet(false);
    });
  }

  const playing = state === "playing" || state === "loading";
  return (
    <div className="letter-voice" data-state={state}>
      <button type="button" className="letter-voice-play" onClick={toggle}
        aria-label={playing ? "Tạm dừng giọng nói" : "Nghe giọng nói"}>
        {state === "loading" ? <LoaderCircle size={18} className="spin" aria-hidden="true" />
          : playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}
      </button>
      <input type="range" className="letter-voice-track" min={0} max={duration} step={100} value={Math.min(position, duration)}
        aria-label="Vị trí trong bản ghi" aria-valuetext={`${voiceTime(position)} trên ${voiceTime(duration)}`}
        style={{ "--progress": `${Math.min(100, (position / duration) * 100)}%` } as CSSProperties}
        onChange={(event) => {
          const next = Number(event.target.value);
          setPosition(next);
          if (audio.current) audio.current.currentTime = next / 1000;
          if (state === "idle") setState("paused");
        }} />
      <span className="letter-voice-time">
        {state === "idle" ? voiceTime(duration) : `${voiceTime(position)} / ${voiceTime(duration)}`}
      </span>
      {failed && <span className="letter-voice-error" role="alert">Chưa phát được</span>}
      <audio ref={audio} src={voice.url} preload="none"
        onPlaying={() => setState("playing")}
        onPause={() => { setState((old) => old === "idle" ? old : "paused"); quiet(false); }}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime * 1000)}
        onEnded={() => { setState("idle"); setPosition(0); quiet(false); }}
        onError={() => { setFailed(true); setState("idle"); quiet(false); }} />
    </div>
  );
}
