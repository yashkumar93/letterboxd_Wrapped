"use client";

import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { createCinemaScore } from "@/lib/cinema-score";

export function useCinemaMusic(act: number | null, identity: string, calm: boolean) {
  const score = useRef<ReturnType<typeof createCinemaScore> | null>(null);
  const [enabled, setEnabled] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    score.current?.setScene(act, identity);
  }, [act, identity]);

  useEffect(() => {
    if (!enabled) return;
    function syncVisibility() {
      score.current?.setAudible(!calm && !document.hidden);
    }
    syncVisibility();
    document.addEventListener("visibilitychange", syncVisibility);
    return () => document.removeEventListener("visibilitychange", syncVisibility);
  }, [enabled, calm]);

  useEffect(() => () => score.current?.dispose(), []);

  function toggle() {
    if (score.current) {
      score.current.dispose();
      score.current = null;
      setEnabled(false);
      return;
    }
    if (calm) return;

    try {
      const playback = createCinemaScore(act, identity);
      score.current = playback;
      setError("");
      setEnabled(true);
      void playback.ready.catch(() => {
        if (score.current !== playback) return;
        playback.dispose();
        score.current = null;
        setEnabled(false);
        setError("Cinema music couldn’t start. Try again.");
      });
    } catch {
      setError("Cinema music is unavailable in this browser.");
    }
  }

  return { enabled, toggle, error };
}

export function MusicToggleButton({ enabled, toggle, calm }: {
  enabled: boolean;
  toggle: () => void;
  calm: boolean;
}) {
  const Icon = enabled && !calm ? Volume2 : VolumeX;
  return (
    <button
      type="button"
      className="music-toggle"
      aria-pressed={enabled}
      disabled={calm && !enabled}
      title={calm ? "Cinema music is paused in Calm mode" : undefined}
      onClick={toggle}
    >
      <Icon size={16} aria-hidden="true" />
      Cinema music
    </button>
  );
}
