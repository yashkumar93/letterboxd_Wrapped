"use client";
import { useMemo, useState } from "react";
import { Film, Catalog, key, ranked, summarize } from "@/lib/credits";
import { posterCell } from "@/lib/posters";
import { CinemaPassport } from "./CinemaPassport";
import { PosterGalaxy } from "./PosterGalaxy";
import { AmbientSectionParticles } from "./Particles";
export type SavedFilm = { Name: string; Year: string; Date: string };
export function DiaryExplorer({
  films,
  catalog,
  likes,
  watchlist,
  onFilm,
}: {
  films: Film[];
  catalog: Catalog;
  likes: SavedFilm[] | null;
  watchlist: SavedFilm[];
  onFilm: (f: Film) => void;
}) {
  const [openedAt] = useState(() => Date.now());
  const [showGalaxy, setShowGalaxy] = useState(false);
  const [sort, setSort] = useState("Watch date"),
    [week, setWeek] = useState(-1),
    [query, setQuery] = useState(""),
    [pick, setPick] = useState(""),
    [decade, setDecade] = useState(-1);
  const s = useMemo(() => summarize(films, catalog), [films, catalog]);
  const first = Date.parse(films[0].date),
    weekOf = (f: Film) => Math.floor((Date.parse(f.date) - first) / 604800000);
  const periods = Array.from(new Set(films.map(weekOf)));
  const decades = ranked(
    films.filter((f) => f.year).map((f) => Math.floor(f.year / 10) * 10 + "s"),
  ).sort(([a], [b]) => a.localeCompare(b));
  const metadata = (f: Film) => catalog[key(f.title, f.year)];
  const listed = films.filter(
    (f) =>
      f.title.toLowerCase().includes(query.toLowerCase()) &&
      (week < 0 || weekOf(f) === periods[week]),
  );
  const wall = [...listed].sort((a, b) =>
    sort === "Rating"
      ? (b.stars || 0) - (a.stars || 0)
      : sort === "Release year"
        ? a.year - b.year
        : sort === "Poster colour"
          ? (metadata(a)?.hue ?? 999) - (metadata(b)?.hue ?? 999)
          : a.date.localeCompare(b.date),
  );
  const takes = films
    .filter((f) => f.stars !== null && metadata(f)?.crowd !== undefined)
    .sort(
      (a, b) =>
        Math.abs(b.stars! - metadata(b).crowd!) -
        Math.abs(a.stars! - metadata(a).crowd!),
    );
  const contrarian = takes.length
    ? Math.round(
        (takes.reduce(
          (sum, film) => sum + Math.abs(film.stars! - metadata(film).crowd!),
          0,
        ) /
          takes.length /
          5) *
          100,
      )
    : null;
  const deep = films.filter(
    (f) => (f.stars || 0) >= 4 && (metadata(f)?.popularity ?? 100) < 50,
  );
  const hearts = new Set(likes?.map((f) => key(f.Name, +f.Year)));
  const seen = new Set(films.map((f) => key(f.title, f.year)));
  const queue = watchlist
    .filter((f) => !seen.has(key(f.Name, +f.Year)))
    .sort((a, b) => a.Date.localeCompare(b.Date));
  function roulette() {
    const pool = queue.filter((f) =>
      catalog[key(f.Name, +f.Year)]?.genres.includes(s.genres[0]?.[0]),
    );
    const eligible = pool.length ? pool : queue;
    setPick(
      eligible[
        crypto.getRandomValues(new Uint32Array(1))[0] %
          Math.max(1, eligible.length)
      ]?.Name || "No remaining watchlist items.",
    );
  }
  const shelf: [string, boolean][] = [
    ["Century Club", films.length >= 100],
    ["Silent Era", films.some((f) => f.year > 0 && f.year < 1930)],
    [
      "Triple Feature Day",
      ranked(films.map((f) => f.date)).some(([, n]) => n >= 3),
    ],
    ["Rewatch Royalty", s.rewatches >= 10],
    [
      "Director Deep Dive",
      ranked(s.matched.map((m) => m.director)).some(([, n]) => n >= 3),
    ],
    ["The Long Haul", s.matched.some((m) => m.minutes >= 180)],
    ["One a Day", new Set(films.map((f) => f.date)).size >= 365],
    ["World Traveler", s.countries.length >= 5],
    ["Review Writer", s.reviews.length >= 10],
    ["Deep Cutter", deep.length >= 1],
    ...[
      "Horror",
      "Drama",
      "Comedy",
      "Action",
      "Animation",
      "Documentary",
      "Fantasy",
      "Thriller",
      "History",
      "Romance",
      "Western",
      "Crime",
      "Mystery",
      "Music",
    ].map((g): [string, boolean] => [
      g + " regular",
      s.genres.some(([genre, n]) => genre === g && n >= 5),
    ]),
  ];
  const row = (f: Film, i: number) => (
    <button key={i} onClick={() => onFilm(f)}>
      {f.title} · {f.year}
    </button>
  );
  return (
    <details className="explore ambient-section">
      <AmbientSectionParticles variant="compact" seed="diary-explorer" />
      <summary>Explore the diary</summary>
      <div className="tools">
        <label>
          Find a film
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <label>
          Order
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            {["Watch date", "Rating", "Release year", "Poster colour"].map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
        </label>
      </div>
      <label>
        Year scrubber ·{" "}
        {week < 0
          ? "Every week"
          : new Date(first + periods[week] * 604800000)
              .toISOString()
              .slice(0, 10)}
        <input
          type="range"
          min="-1"
          max={periods.length - 1}
          value={week}
          onChange={(e) => setWeek(+e.target.value)}
        />
      </label>
      <div className="wall">
        {wall.map((f, i) => {
          const cell = posterCell(f);
          return (
            <button key={i} onClick={() => onFilm(f)}>
              {cell !== undefined && (
                <span
                  aria-hidden="true"
                  style={{
                    display: "block",
                    width: 100,
                    height: 150,
                    backgroundImage: "url(/poster-atlas.jpg)",
                    backgroundPosition:
                      -(cell % 16) * 100 +
                      "px " +
                      -Math.floor(cell / 16) * 150 +
                      "px",
                  }}
                />
              )}
              <strong>{f.title}</strong>
              <small>
                {f.year} · {f.stars ? f.stars + " ★" : "Unrated"}
              </small>
            </button>
          );
        })}
      </div>
      <h3>Decade time machine</h3>
      <label>
        {decade === -1 ? "All decades" : decades[decade]?.[0]}
        <input
          type="range"
          min="-1"
          max={decades.length - 1}
          value={decade}
          onChange={(e) => setDecade(+e.target.value)}
        />
      </label>
      {decades
        .filter((_, i) => decade < 0 || decade === i)
        .map(([d, n]) => (
          <p key={d}>
            {d} <meter value={n} max={films.length} /> {n} screenings
          </p>
        ))}
      <button
        aria-expanded={showGalaxy}
        onClick={() => setShowGalaxy(!showGalaxy)}
      >
        {showGalaxy ? "Close Poster Galaxy" : "Open Poster Galaxy"}
      </button>
      {showGalaxy && (
        <PosterGalaxy films={films} catalog={catalog} onFilm={onFilm} />
      )}
      <CinemaPassport films={films} catalog={catalog} />
      <h3>Hot Take Court</h3>
      <small>
        Comparison uses the indexed TMDB crowd average, converted to five stars.
      </small>
      {contrarian !== null && (
        <p>
          Contrarian Index · {contrarian}/100 across {takes.length} comparable
          ratings
        </p>
      )}
      {takes.length ? (
        takes.slice(0, 5).map((f, i) => (
          <p key={i}>
            {row(f, i)} · You {f.stars} / TMDB {metadata(f).crowd?.toFixed(1)}
          </p>
        ))
      ) : (
        <p>No comparable ratings.</p>
      )}
      <h3>Deep cuts</h3>
      <div className="tools">
        {deep.length
          ? deep.map((film, i) => (
              <div key={i}>
                {row(film, i)}{" "}
                <small>
                  {100 - metadata(film).popularity!}th obscurity percentile in
                  the indexed vote-count snapshot
                </small>
              </div>
            ))
          : "No highly rated, low-vote films in this selection."}
      </div>
      {likes && (
        <>
          <h3>Hearts vs stars</h3>
          <p>Hearted under three stars</p>
          {films
            .filter(
              (f) =>
                hearts.has(key(f.title, f.year)) &&
                f.stars !== null &&
                f.stars < 3,
            )
            .map(row)}
          <p>Five stars without a heart</p>
          {films
            .filter((f) => !hearts.has(key(f.title, f.year)) && f.stars === 5)
            .map(row)}
        </>
      )}
      <h3>Achievement shelf</h3>
      <p>
        {shelf
          .filter(([, earned]) => earned)
          .map(([name]) => name)
          .join(" · ") || "Your next screening could unlock a badge."}
      </p>
      {watchlist.length > 0 && (
        <>
          <h3>Watchlist archaeology</h3>
          <p>
            {watchlist.length - queue.length} of {watchlist.length} current
            watchlist titles appear in this diary selection. Previously removed
            watchlist entries are unavailable.
          </p>
          {queue.slice(0, 3).map((f, i) => (
            <p key={i}>
              {f.Name} ·{" "}
              {Math.max(
                0,
                Math.floor((openedAt - Date.parse(f.Date)) / 86400000),
              )}{" "}
              days on your list
            </p>
          ))}
          <button onClick={roulette}>Spin watchlist roulette</button>
          <p role="status">{pick}</p>
        </>
      )}
    </details>
  );
}
