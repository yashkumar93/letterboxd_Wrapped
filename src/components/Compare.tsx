"use client";
import { useEffect, useMemo, useState } from "react";
import { type Film, type Catalog, key, ranked, summarize } from "@/lib/credits";
import { CreatorKit } from "./CreatorKit";
import { AmbientSectionParticles } from "./Particles";

type Fingerprint = {
  v: 1;
  name: string;
  axes: Record<string, number | null>;
  genres: string[];
  decades: string[];
  top: string[];
  sketch: number[];
};
function encode(fp: Fingerprint) {
  return btoa(
    Array.from(new TextEncoder().encode(JSON.stringify(fp)), (b) =>
      String.fromCharCode(b),
    ).join(""),
  )
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}
function decode(link: string): Fingerprint {
  const data = link.split("#taste=")[1];
  if (!data || data.length > 8000) throw Error("Choose a Letterboxd Wrapped taste link.");
  const fp = JSON.parse(
    new TextDecoder().decode(
      Uint8Array.from(
        atob(data.replaceAll("-", "+").replaceAll("_", "/")),
        (c) => c.charCodeAt(0),
      ),
    ),
  );
  if (
    fp.v !== 1 ||
    typeof fp.name !== "string" ||
    fp.name.length > 40 ||
    !fp.axes ||
    Object.keys(fp.axes).length !== 9 ||
    !Object.values(fp.axes).every(
      (v) => v === null || (typeof v === "number" && v >= 0 && v <= 100),
    ) ||
    ![fp.genres, fp.decades, fp.top].every(
      (a) =>
        Array.isArray(a) &&
        a.length <= 32 &&
        a.every((x) => typeof x === "string" && x.length <= 250),
    ) ||
    fp.sketch?.length !== 32 ||
    !fp.sketch.every(Number.isSafeInteger)
  )
    throw Error("Invalid taste fingerprint.");
  return fp;
}
function overlap(a: Fingerprint, b: Fingerprint) {
  if ([a, b].some((fp) => fp.sketch.every((value) => value === 0xffffffff)))
    return 0;
  return Math.round(
    (100 * a.sketch.filter((v, i) => v === b.sketch[i]).length) /
      a.sketch.length,
  );
}
function match(a: Fingerprint, b: Fingerprint) {
  const paired = Object.entries(a.axes).flatMap(([k, v]) =>
    typeof v === "number" && typeof b.axes[k] === "number"
      ? [Math.abs(v - b.axes[k]!)]
      : [],
  );
  const vector = (x: string[], y: string[]) => {
    const all = new Set([...x, ...y]);
    return all.size
      ? (100 * x.filter((s) => y.includes(s)).length) / all.size
      : null;
  };
  const scores = [
    paired.length
      ? 100 - paired.reduce((s, n) => s + n, 0) / paired.length
      : null,
    vector(a.genres, b.genres),
    vector(a.decades, b.decades),
    overlap(a, b),
  ].filter((n): n is number => n !== null);
  return Math.round(scores.reduce((s, n) => s + n, 0) / scores.length);
}
export function Compare({
  films,
  catalog,
  onInvite,
}: {
  films: Film[];
  catalog: Catalog;
  onInvite: () => void;
}) {
  const [guests, setGuests] = useState<Fingerprint[]>([]),
    [field, setField] = useState(""),
    [message, setMessage] = useState(""),
    [link, setLink] = useState(""),
    [include, setInclude] = useState(false);
  useEffect(() => {
    if (location.hash.startsWith("#taste=")) setField(location.href);
  }, []);
  const self = useMemo<Fingerprint>(() => {
    const s = summarize(films, catalog);
    const sketch = Array.from({ length: 32 }, (_, i) => {
      let min = 0xffffffff;
      for (const f of s.unique.values()) {
        let h = Math.imul(i + 1, 0x9e3779b1);
        for (const c of key(f.title, f.year))
          h = Math.imul(h ^ c.charCodeAt(0), 16777619);
        h ^= h >>> 16;
        h = Math.imul(h, 0x85ebca6b);
        min = Math.min(min, (h ^ (h >>> 13)) >>> 0);
      }
      return min;
    });
    return {
      v: 1 as const,
      name: s.primary,
      axes: s.axes,
      genres: s.genres.slice(0, 5).map((g) => g[0]),
      decades: ranked(
        films
          .filter((f) => f.year)
          .map((f) => Math.floor(f.year / 10) * 10 + "s"),
      )
        .slice(0, 5)
        .map((g) => g[0]),
      top: include
        ? [...s.unique.values()]
            .sort((a, b) => (b.stars || 0) - (a.stars || 0))
            .slice(0, 4)
            .map((f) => f.title.slice(0, 250))
        : [],
      sketch,
    };
  }, [films, catalog, include]);
  const crew = [self, ...guests],
    names = crew.map((f, i) => (i ? "Guest " + i + " · " + f.name : "You"));
  return (
    <details className="compare ambient-section">
      <AmbientSectionParticles variant="compact" seed="compare" />
      <summary>Taste Twin, Versus and Crew</summary>
      <p>
        Compare locally with up to eleven friends. A taste link contains your
        scores, genre and decade preferences, and a compact watch-history
        sketch.
      </p>
      <label>
        <input
          type="checkbox"
          checked={include}
          onChange={(e) => {
            setInclude(e.target.checked);
            setLink("");
          }}
        />{" "}
        Include my four top titles
      </label>
      {include && <p>{self.top.join(" · ")}</p>}
      <div className="tools">
        <button
          onClick={async () => {
            const url = location.origin + "/#taste=" + encode(self);
            setLink(url);
            onInvite();
            try {
              await navigator.clipboard.writeText(url);
              setMessage("Taste link copied.");
            } catch {
              setMessage("Select and copy your link.");
            }
          }}
        >
          Create my taste link
        </button>
      </div>
      {link && (
        <label>
          Your link
          <input readOnly value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
      <form
        className="tools"
        onSubmit={(e) => {
          e.preventDefault();
          try {
            const fp = decode(field.trim());
            if (guests.some((g) => encode(g) === encode(fp)))
              throw Error("Already in your crew.");
            setGuests([...guests, fp]);
            setField("");
            setMessage("Friend added.");
          } catch (err) {
            setMessage(
              err instanceof Error ? err.message : "Invalid taste link.",
            );
          }
        }}
      >
        <label>
          Friend’s link
          <input
            required
            value={field}
            onChange={(e) => setField(e.target.value)}
          />
        </label>
        <button disabled={crew.length >= 12}>Compare</button>
      </form>
      <p role="status">{message}</p>
      {guests.map((g, i) => {
        const score = match(self, g),
          pairs = Object.entries(self.axes)
            .filter(([k, v]) => v !== null && typeof g.axes[k] === "number")
            .sort(
              ([a, v], [b, w]) =>
                Math.abs(w! - g.axes[b]!) - Math.abs(v! - g.axes[a]!),
            );
        return (
          <section key={i}>
            <h3>
              {names[i + 1]} · {score}% compatibility
            </h3>
            <p>
              {score >= 80
                ? "Taste twins"
                : score >= 55
                  ? "Kindred critics"
                  : "Double-feature opposites"}{" "}
              · strongest difference: {pairs[0]?.[0] || "Unknown"}.
            </p>
            <p>
              Watch together:{" "}
              {g.top
                .filter((t) => !films.some((f) => f.title === t))
                .slice(0, 2)
                .join(", ") || "No unseen picks shared."}
            </p>
            <details>
              <summary>Versus scores</summary>
              {pairs.map(([k, v]) => (
                <p key={k}>
                  {k} · {v} vs {g.axes[k]} ·{" "}
                  {v === g.axes[k]
                    ? "Tie"
                    : v! > g.axes[k]!
                      ? "You lead"
                      : "Guest leads"}
                </p>
              ))}
            </details>
            <button onClick={() => setGuests(guests.filter((_, j) => j !== i))}>
              Remove guest {i + 1}
            </button>
          </section>
        );
      })}
      {guests.length > 0 && (
        <>
          <h3>Crew awards</h3>
          {[
            ["Most generous", "Generosity"],
            ["World traveler", "World"],
            ["Rewatch royalty", "Loyalty"],
            ["Harshest critic", "Generosity"],
          ].map(([award, axis]) => {
            const available = crew
              .map((f, i) => ({ v: f.axes[axis], i }))
              .filter((a) => a.v !== null)
              .sort((a, b) =>
                award === "Harshest critic" ? a.v! - b.v! : b.v! - a.v!,
              );
            return (
              <p key={award}>
                {award} ·{" "}
                {available
                  .filter((a) => a.v === available[0]?.v)
                  .map((a) => names[a.i])
                  .join(" + ") || "Unknown"}
              </p>
            );
          })}
          <div style={{ overflowX: "auto" }}>
            <table>
              <caption>Estimated watch overlap</caption>
              <thead>
                <tr>
                  <th>Member</th>
                  {names.map((n, i) => (
                    <th key={i}>{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {crew.map((f, i) => (
                  <tr key={i}>
                    <th>{names[i]}</th>
                    {crew.map((g, j) => (
                      <td key={j}>{overlap(f, g)}%</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
      <CreatorKit decode={decode} ambient={false} />
    </details>
  );
}
