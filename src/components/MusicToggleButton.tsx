"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Pause, Volume2, VolumeX } from "lucide-react";
import { createCinemaScore } from "@/lib/cinema-score";

export function useCinemaMusic(act: number | null, identity: string, calm: boolean) {
  const score = useRef<ReturnType<typeof createCinemaScore> | null>(null);
  const [status, setStatus] = useState<"off" | "starting" | "on">("off");
  const [error, setError] = useState("");
  const enabled = status === "on";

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

  useEffect(() => () => {
    const playback = score.current;
    score.current = null;
    playback?.dispose();
  }, []);

  function toggle() {
    if (score.current) {
      score.current.dispose();
      score.current = null;
      setStatus("off");
      return;
    }
    if (calm) return;

    try {
      const playback = createCinemaScore(act, identity);
      score.current = playback;
      setError("");
      setStatus("starting");
      void playback.ready.then(
        () => {
          if (score.current === playback) setStatus("on");
        },
        () => {
          if (score.current !== playback) return;
          playback.dispose();
          score.current = null;
          setStatus("off");
          setError("Cinema music couldn’t start. Try again.");
        },
      );
    } catch {
      setError("Cinema music is unavailable in this browser.");
    }
  }

  return { enabled, starting: status === "starting", toggle, error };
}

export function MusicToggleButton({ enabled, starting, toggle, calm }: {
  enabled: boolean;
  starting: boolean;
  toggle: () => void;
  calm: boolean;
}) {
  const descriptionId = useId();
  const selected = enabled || starting;
  const state = calm && selected ? "Paused" : starting ? "Starting" : enabled ? "On" : "Off";
  const Icon = state === "Paused" ? Pause : selected ? Volume2 : VolumeX;
  const description = calm
    ? selected ? "Paused in Calm mode." : "Cinema music is unavailable while Calm mode is on."
    : starting ? "Starting the soundtrack." : undefined;

  return (
    <>
      <button
        type="button"
        className="music-toggle"
        data-state={state.toLowerCase()}
        aria-pressed={selected}
        aria-disabled={(calm && !selected) || undefined}
        aria-describedby={description ? descriptionId : undefined}
        onClick={toggle}
      >
        <Icon size={16} aria-hidden="true" />
        <span className="music-toggle-label">
          Cinema music
          <span className="music-toggle-state" aria-hidden="true">{state}</span>
        </span>
      </button>
      {description && <span id={descriptionId} className="sr-only">{description}</span>}
    </>
  );
}
