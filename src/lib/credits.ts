import Papa from "papaparse";

export type Film = {
  id: string;
  title: string;
  year: number;
  date: string;
  stars: number | null;
  rewatch: boolean;
  review: string;
};
export type Meta = {
  genres: string[];
  minutes: number;
  country: string;
  director: string;
  cast: string[];
  poster?: string;
  hue?: number;
  crowd?: number;
  language?: string;
  countries?: string[];
  popularity?: number;
};
export type Catalog = Record<string, Meta>;
export const key = (title: string, year: number) =>
  title.trim().toLowerCase() + "|" + year;

export function isDiaryDate(date: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}

type Row = Record<string, string>;
function rows(csv: string) {
  return Papa.parse<Row>(csv, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  }).data;
}
export function readDiary(diary: string, reviews = ""): Film[] {
  const reviewMap = new Map(
    rows(reviews).map((r) => [
      key(r.Name || "", +r.Year) + (r["Watched Date"] || r.Date),
      r.Review || "",
    ]),
  );
  return rows(diary)
    .flatMap((r) => {
      const date = r["Watched Date"]?.trim() || r.Date?.trim();
      if (
        !r.Name?.trim() ||
        !isDiaryDate(date)
      )
        return [];
      const filmKey = key(r.Name, +r.Year);
      return [
        {
          id: r["Letterboxd URI"]?.trim() || filmKey,
          title: r.Name.trim(),
          year: +r.Year || 0,
          date,
          stars: +r.Rating >= 0.5 && +r.Rating <= 5 ? +r.Rating : null,
          rewatch: r.Rewatch?.trim().toLowerCase() === "yes",
          review: reviewMap.get(filmKey + date) || "",
        },
      ];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
export function ranked(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values.filter(Boolean))
    counts.set(value, (counts.get(value) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}
const mean = (v: number[]) =>
  v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
const pct = (v: number) => Math.round(Math.max(0, Math.min(100, v)));
export function summarize(films: Film[], catalog: Catalog) {
  const matched = films.flatMap((f) => catalog[key(f.title, f.year)] || []);
  const years = films
    .map((f) => f.year)
    .filter(Boolean)
    .sort((a, b) => a - b);
  const median = years.length
    ? Math.floor(
        (years[Math.floor((years.length - 1) / 2)] +
          years[Math.floor(years.length / 2)]) /
          2,
      )
    : null;
  const ratings = films.flatMap((f) => (f.stars === null ? [] : [f.stars]));
  const avg = mean(ratings);
  const genres = ranked(matched.flatMap((m) => m.genres));
  const countries = ranked(
    matched.flatMap((m) => (m.countries?.length ? m.countries : [m.country])),
  );
  const rewatches = films.filter((f) => f.rewatch).length;
  const reviews = films.map((f) => f.review).filter(Boolean);
  const popularity = matched.flatMap((m) =>
    m.popularity === undefined ? [] : [m.popularity],
  );
  const axes = {
    Volume: pct(films.length / 2),
    Obscurity: popularity.length ? pct(100 - mean(popularity)) : null,
    Era: median ? pct(2026 - median) : null,
    World: matched.length ? pct(countries.length * 10) : null,
    Breadth: matched.length ? pct(genres.length * 7) : null,
    Generosity: ratings.length ? pct(avg * 20) : null,
    Volatility: ratings.length
      ? pct(Math.sqrt(mean(ratings.map((v) => (v - avg) ** 2))) * 60)
      : null,
    Loyalty: pct((100 * rewatches) / Math.max(1, films.length)),
    Verbosity: pct(mean(reviews.map((r) => r.trim().split(/\s+/).length))),
  };
  const scores: [string, number][] = [
    ["Deep Cutter", axes.Obscurity ?? -1],
    ["Passport Holder", axes.World ?? -1],
    ["Time Traveler", axes.Era ?? -1],
    ["Marathoner", axes.Volume],
    ["Genre Tourist", axes.Breadth ?? -1],
    ["Soft Touch", avg >= 4 ? (avg - 3) * 50 : -1],
    ["Wild Card", axes.Volatility ?? -1],
    ["Repeat Customer", axes.Loyalty],
    ["Essayist", axes.Verbosity],
    ["Harsh Critic", ratings.length ? (5 - avg) * 21 : -1],
    ["Silent Witness", reviews.length ? -1 : 32],
    ["Archivist", new Set(years.map((y) => Math.floor(y / 10))).size * 10],
    [
      "Double Feature Fan",
      Math.min(100, (ranked(films.map((f) => f.date))[0]?.[1] || 0) * 15),
    ],
    [
      "Opening Night Regular",
      pct(mean(films.map((f) => (f.year === +f.date.slice(0, 4) ? 100 : 0)))),
    ],
    [
      "Genre Loyalist",
      matched.length ? (80 * (genres[0]?.[1] || 0)) / matched.length : -1,
    ],
    ["Star Gazer", (ratings.length * 55) / Math.max(1, films.length)],
    [
      "Weekend Regular",
      pct(
        mean(
          films.map((f) =>
            [0, 6].includes(new Date(f.date).getUTCDay()) ? 90 : 0,
          ),
        ),
      ),
    ],
  ];
  scores.sort((a, b) => b[1] - a[1]);
  if (!films.length)
    scores.splice(0, 2, ["Unclassified", 0], ["No screenings", 0]);
  let hash = 2166136261;
  for (const c of films
    .map((f) => [f.id, f.date, f.stars].join("|"))
    .sort()
    .join("\n"))
    hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  const rarity =
    scores[0][1] >= 95
      ? "Legendary"
      : scores[0][1] >= 80
        ? "Epic"
        : scores[0][1] >= 65
          ? "Rare"
          : "Common";
  return {
    matched,
    median,
    avg,
    ratings,
    genres,
    countries,
    rewatches,
    reviews,
    axes,
    primary: scores[0][0],
    runner: scores[1][0],
    serial: String((hash >>> 0) % 1000000).padStart(6, "0"),
    rarity,
    minutes: matched.reduce((s, m) => s + m.minutes, 0),
    month: ranked(films.map((f) => f.date.slice(5, 7)))[0]?.[0],
    unique: new Map(films.map((f) => [f.id, f])),
  };
}
