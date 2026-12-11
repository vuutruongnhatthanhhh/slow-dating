"use client";

import { Volume2, VolumeX } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const musicKey = "slow-dating.music";
const MusicContext = createContext({ enabled: true, toggle: () => {} });

export function MusicProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(true);
  const preference = useRef(true);
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const track = audio.current;
    if (!track) return;
    track.volume = .38;
    try {
      preference.current = localStorage.getItem(musicKey) !== "off";
      setEnabled(preference.current);
    } catch {}

    function startOnInteraction(event: Event) {
      if (!preference.current || !track?.paused) return;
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
    if (next) void audio.current?.play().catch(() => {});
    else audio.current?.pause();
  }

  return (
    <MusicContext.Provider value={{ enabled, toggle }}>
      {children}
      <audio ref={audio} src="/audio/vinh-tam-su.mp3" loop preload="none" />
    </MusicContext.Provider>
  );
}

export function useSoundEnabled() {
  return useContext(MusicContext).enabled;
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
