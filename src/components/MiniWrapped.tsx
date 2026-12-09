"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { editionFilms, editionLabel } from "@/lib/editions";
import type { Film } from "@/lib/credits";
import { AmbientSectionParticles } from "./Particles";

const storageKey = "credits-mini-history-v1";
type Entry = { period: string; screenings: number; imported: string };
type History = { reminder: boolean; entries: Entry[] };

function readSavedHistory() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function subscribeHistory(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(storageKey, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(storageKey, onChange);
  };
}

export function MiniWrapped({ films }: { films: Film[] }) {
  const raw = useSyncExternalStore(
    subscribeHistory,
    readSavedHistory,
    () => null,
  );
  let history: History | null = null;
  try {
    const saved = JSON.parse(raw ?? "null");
    if (Array.isArray(saved?.entries)) history = saved;
  } catch {}
  const [status, setStatus] = useState("");
  const [month] = useState(() =>
    new Date().toLocaleDateString("sv-SE").slice(0, 7),
  );
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      void navigator.serviceWorker
        .register("/credits-worker.js")
        .catch(() => {});
    }
  }, []);
  function save(value: History) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(value));
      window.dispatchEvent(new Event(storageKey));
    } catch {
      setStatus("This browser could not save local history.");
    }
  }
  return (
    <details className="ambient-section">
      <AmbientSectionParticles variant="compact" seed="mini-wrapped" />
      <summary>Monthly Mini-Wrapped</summary>
      <p>
        Choose a month in the edition picker after importing a diary. You can
        also install Letterboxd Wrapped from your browser menu.
      </p>
      {!history ? (
        <button onClick={() => save({ reminder: false, entries: [] })}>
          Enable local monthly history
        </button>
      ) : (
        <>
          <label>
            <input
              type="checkbox"
              checked={history.reminder}
              onChange={(event) =>
                save({ ...history, reminder: event.target.checked })
              }
            />{" "}
            Show a reminder when I open Letterboxd Wrapped in a new month
          </label>
          {history.reminder &&
            !history.entries.some((entry) =>
              entry.imported.startsWith(month),
            ) && (
              <p>Time for a fresh diary export for {editionLabel(month)}.</p>
            )}
          <div className="tools">
            <button
              disabled={!films.length}
              onClick={() => {
                const imported = new Date().toLocaleDateString("sv-SE");
                const entries = new Map(
                  history.entries.map((entry) => [entry.period, entry]),
                );
                for (const period of new Set(
                  films.map((film) => film.date.slice(0, 7)),
                )) {
                  entries.set(period, {
                    period,
                    screenings: editionFilms(films, period).length,
                    imported,
                  });
                }
                save({
                  ...history,
                  entries: [...entries.values()].sort((a, b) =>
                    b.period.localeCompare(a.period),
                  ),
                });
              }}
            >
              Save monthly counts from this diary
            </button>
            <button
              onClick={() => {
                try {
                  localStorage.removeItem(storageKey);
                  window.dispatchEvent(new Event(storageKey));
                  setStatus("Local monthly history cleared.");
                } catch {
                  setStatus("This browser could not clear local history.");
                }
              }}
            >
              Clear local history
            </button>
          </div>
          {history.entries.length > 0 && (
            <ul>
              {history.entries.map((entry) => (
                <li key={entry.period}>
                  {editionLabel(entry.period)} · {entry.screenings} screenings
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <p role="status">{status}</p>
    </details>
  );
}
