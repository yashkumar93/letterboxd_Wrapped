"use client";

import { useState } from "react";
import type { Film } from "@/lib/credits";
import { AmbientSectionParticles } from "./Particles";

const ballots = {
  "Best Picture": [
    "Bugonia",
    "F1",
    "Frankenstein",
    "Hamnet",
    "Marty Supreme",
    "One Battle After Another",
    "The Secret Agent",
    "Sentimental Value",
    "Sinners",
    "Train Dreams",
  ],
  Directing: [
    "Hamnet",
    "Marty Supreme",
    "One Battle After Another",
    "Sentimental Value",
    "Sinners",
  ],
  "Original Score": [
    "Bugonia",
    "Frankenstein",
    "Hamnet",
    "One Battle After Another",
    "Sinners",
  ],
};

export function AwardsSeason({ films }: { films: Film[] }) {
  const [picks, setPicks] = useState<Record<string, string>>({});
  const watched = new Map(
    films
      .filter((film) => film.year === 2025)
      .sort((a, b) => (a.stars ?? 0) - (b.stars ?? 0))
      .map((film) => [film.title.toLowerCase(), film]),
  );
  const getFilm = (name: string) =>
    watched.get(name.toLowerCase()) ??
    (name === "F1"
      ? watched.get("f1 the movie")
      : name === "The Secret Agent"
        ? watched.get("o agente secreto")
        : undefined);
  function save() {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#19252e";
    ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = "#ff9975";
    ctx.font = "32px monospace";
    ctx.fillText("LETTERBOXD WRAPPED / 98th Academy Awards", 72, 110);
    ctx.fillStyle = "#fff3dc";
    ctx.font = "80px Georgia";
    ctx.fillText("My awards ballot", 72, 240);
    Object.keys(ballots).forEach((category, i) => {
      ctx.fillStyle = "#ff9975";
      ctx.font = "28px monospace";
      ctx.fillText(category.toUpperCase(), 72, 410 + i * 225);
      ctx.fillStyle = "#fff3dc";
      ctx.font = "52px Georgia";
      ctx.fillText(picks[category] || "Abstained", 72, 485 + i * 225, 936);
    });
    ctx.font = "24px monospace";
    ctx.fillText(location.host, 72, 1260);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "letterboxd-wrapped-awards-ballot.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  }
  return (
    <details className="ambient-section">
      <AmbientSectionParticles variant="compact" seed="awards-season" />
      <summary>Awards-season edition</summary>
      <h3>98th Academy Awards</h3>
      <p>
        You logged{" "}
        {ballots["Best Picture"].filter((name) => getFilm(name)).length} of the
        ten Best Picture nominees across your imported diary.
      </p>
      <p>
        <a
          href="https://www.oscars.org/oscars/ceremonies/2026"
          target="_blank"
          rel="noreferrer"
        >
          Official nominations
        </a>
      </p>
      <div className="tools">
        {Object.entries(ballots).map(([category, names]) => (
          <label key={category}>
            {category}
            <select
              aria-label={category}
              value={picks[category] || ""}
              onChange={(event) =>
                setPicks({ ...picks, [category]: event.target.value })
              }
            >
              <option value="">Choose a nominee</option>
              {names.map((name) => {
                const film = getFilm(name);
                return (
                  <option key={name} value={name}>
                    {name}
                    {film
                      ? film.stars
                        ? " · " + film.stars + " ★"
                        : " · logged"
                      : ""}
                  </option>
                );
              })}
            </select>
          </label>
        ))}
      </div>
      <button disabled={!Object.values(picks).some(Boolean)} onClick={save}>
        Save ballot PNG
      </button>
    </details>
  );
}
