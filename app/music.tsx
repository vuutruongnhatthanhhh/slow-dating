"use client";

import { Volume2, VolumeX } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const musicKey = "slow-dating.music";
const MusicContext = createContext({ enabled: true, toggle: () => {}, hush: (_quiet: boolean) => {} });

export function MusicProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  const preference = useRef(true);
  const audio = useRef<HTMLAudioElement>(null);
  // Recording or playing a voice pauses the music, and it comes back once the last of them ends.
  const hushes = useRef(0);
  const resumeAfterHush = useRef(false);

  useEffect(() => {
    const track = audio.current;
    if (!track) return;
    track.volume = .38;
    try {
      preference.current = localStorage.getItem(musicKey) !== "off";
      setEnabled(preference.current);
    } catch {}

    function startOnInteraction(event: Event) {
      if (!preference.current || !track?.paused || hushes.current > 0) return;
      if (event.target instanceof Element && event.target.closest("[data-music-toggle]")) return;
      void track.play().catch(() => {});
    }
    window.addEventListener("click", startOnInteraction, true);
    window.addEventListener("keydown", startOnInteraction, true);
    return () => {
      window.removeEventListener("click", startOnInteraction, true);
      window.removeEventListener("keydown", startOnInteraction, true);
      track.pause();
    };
  }, []);

  function toggle() {
    const next = !preference.current;
    preference.current = next;
    setEnabled(next);
    try { localStorage.setItem(musicKey, next ? "on" : "off"); } catch {}
    if (next && hushes.current > 0) resumeAfterHush.current = true;
    else if (next) void audio.current?.play().catch(() => {});
    else {
      resumeAfterHush.current = false;
      audio.current?.pause();
    }
  }

  const hush = useCallback((quiet: boolean) => {
    hushes.current = Math.max(0, hushes.current + (quiet ? 1 : -1));
    const track = audio.current;
    if (!track) return;
    if (hushes.current > 0) {
      if (!track.paused) {
        resumeAfterHush.current = true;
        track.pause();
      }
    } else if (resumeAfterHush.current) {
      resumeAfterHush.current = false;
      if (preference.current) void track.play().catch(() => {});
    }
  }, []);

  return (
    <MusicContext.Provider value={{ enabled, toggle, hush }}>
      {children}
      <audio ref={audio} src="/audio/vinh-tam-su.mp3" loop preload="none" />
    </MusicContext.Provider>
  );
}

export function useSoundEnabled() {
  return useContext(MusicContext).enabled;
}

/** Pauses the music while `quiet` is passed as true, until the same caller passes false. */
export function useHushMusic() {
  return useContext(MusicContext).hush;
}

export function MusicToggle({ className }: { className: string }) {
  const { enabled, toggle } = useContext(MusicContext);
  const Icon = enabled ? Volume2 : VolumeX;
  return (
    <button type="button" className={className} aria-label="Âm thanh" aria-pressed={enabled}
      title={enabled ? "Tắt âm thanh" : "Bật âm thanh"} onClick={toggle} data-music-toggle>
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}
