"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Papa from "papaparse";
import { DiaryExplorer, type SavedFilm } from "@/components/DiaryExplorer";
import Link from "next/link";
import JSZip from "jszip";
import { Film as Reel, Ticket } from "lucide-react";
import {
  type Film,
  type Catalog,
  key,
  readDiary,
  ranked,
  summarize,
} from "@/lib/credits";
import { catalog as starters } from "@/lib/catalog";
import { Compare } from "@/components/Compare";
import { ShareStudio } from "@/components/ShareStudio";
import { TimeCapsule } from "@/components/TimeCapsule";
import { LocalPersona } from "@/components/LocalPersona";
import { MiniWrapped } from "@/components/MiniWrapped";
import { AwardsSeason } from "@/components/AwardsSeason";
import { QuickPeek } from "@/components/QuickPeek";
import { DiaryUpload, DiaryUploadMeta } from "@/components/DiaryUpload";
import { WrappedCards } from "@/components/WrappedCards";
import { CreatorKit } from "@/components/CreatorKit";
import {
  AmbientSectionParticles,
  AtmosphereProvider,
} from "@/components/Particles";
import { playCinemaScore } from "@/lib/cinema-score";
import { editionFilms, editionLabel, previousEdition } from "@/lib/editions";
import { countCliches, fourWordReview } from "@/lib/review-voice";
import { readLetterboxdFeed } from "@/lib/letterboxd-feed";

const acts = ["The Numbers", "Your Taste", "Your Voice", "What’s Next"];
const actNumbers = ["I", "II", "III", "IV"];
const programme = [
  "Screenings, ratings and the month you watched most.",
  "The genres and eras that shaped your taste.",
  "The words and phrases that recur in your reviews.",
  "A viewing quest and a card to share.",
];
const reelCount = 8;
const reducedMotionQuery = "(prefers-reduced-motion: reduce)";
const compactRecapQuery = "(max-width: 650px), (orientation: landscape) and (max-height: 500px) and (pointer: coarse)";

function subscribeToReducedMotion(update: () => void) {
  const preference = window.matchMedia(reducedMotionQuery);
  preference.addEventListener("change", update);
  return () => preference.removeEventListener("change", update);
}

function prefersReducedMotion() {
  return window.matchMedia(reducedMotionQuery).matches;
}

function serverReducedMotion() {
  return false;
}

const tones = ["Plain", "Wholesome", "Film Bro", "Roast Me", "Deadpan"];
const lines = [
  "Your diary in four acts.",
  "Here’s to every seat you took.",
  "Roll the extended cut.",
  "Your watchlist wants a word.",
  "Attendance has been recorded.",
];
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(Date.UTC(2026, i, 1)).toLocaleString("en", {
    month: "long",
    timeZone: "UTC",
  }),
);
type Guess = { total: string; average: string; genre: string; month: string };
const blank: Guess = { total: "", average: "", genre: "", month: "" };
type Stage = "upload" | "guess" | "story";
type LoadSource = "profile" | "export";
const genres = [
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Family",
  "Fantasy",
  "History",
  "Horror",
  "Music",
  "Mystery",
  "Romance",
  "Science Fiction",
  "Thriller",
  "War",
  "Western",
  "TV Movie",
];

export default function Credits() {
  const [films, setFilms] = useState<Film[]>([]),
    [catalog, setCatalog] = useState<Catalog>(starters);
  const [stage, setStage] = useState<Stage>("upload"),
    [period, setPeriod] = useState("2026"),
    [act, setAct] = useState(0);
  const [profileUsername, setProfileUsername] = useState<string | null>(null);
  const [titleMotion, setTitleMotion] = useState<"chapter" | null>(null);
  const [tone, setTone] = useState("Plain"),
    [calmMode, setCalmMode] = useState(false),
    [noAI, setNoAI] = useState(true);
  const reducedMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    prefersReducedMotion,
    serverReducedMotion,
  );
  const calm = calmMode || reducedMotion;
  const [busy, setBusy] = useState(""),
    [error, setError] = useState<{ source: LoadSource; text: string } | null>(null),
    [guess, setGuess] = useState<Guess>(blank);
  const [loading, setLoading] = useState<LoadSource | null>(null);
  const loadInProgress = useRef(false);
  const hasFilmIndex = useRef(false);
  const filmIndexRequest = useRef<Promise<void> | null>(null);
  const [indexedReels, setIndexedReels] = useState<number | null>(null);
  const [catalogWarning, setCatalogWarning] = useState("");
  const [receipts, setReceipts] = useState<{
    label: string;
    films: Film[];
    open: boolean;
  } | null>(null);
  const receiptsOpen = receipts?.open ?? false;
  const [hidden, setHidden] = useState<string[]>([]);
  const [network, setNetwork] = useState<string[]>([]);
  const [likes, setLikes] = useState<SavedFilm[] | null>(null),
    [watchlist, setWatchlist] = useState<SavedFilm[]>([]);
  const [audit, setAudit] = useState<string[]>([]),
    [persona, setPersona] = useState("");
  const [skin, setSkin] = useState("35mm"),
    [commentary, setCommentary] = useState(false),
    [bonus, setBonus] = useState(false),
    [sound, setSound] = useState(false);
  const audio = useRef<AudioContext | null>(null),
    holdTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [auto, setAuto] = useState(false),
    [held, setHeld] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null),
    touch = useRef({ x: 0, y: 0 });
  const [measure, setMeasure] = useState(false);
  const counted = useRef(new Set<string>());
  const request = (v: string) => setAudit((a) => [...a, v]);
  function event(name: string) {
    if (!measure || counted.current.has(name)) return;
    counted.current.add(name);
    const body = JSON.stringify({ event: name });
    request("POST /api/events " + body);
    void fetch("/api/events", {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: { "Content-Type": "application/json" },
      body,
    }).catch(() => {});
  }
  useEffect(() => {
    const observer = new PerformanceObserver((list) =>
      setNetwork((old) =>
        Array.from(new Set([...old, ...list.getEntries().map((e) => e.name)])),
      ),
    );
    observer.observe({ type: "resource", buffered: true });
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (receipts?.open && !dialog.current?.open) dialog.current?.showModal();
  }, [receipts]);
  useEffect(() => {
    if (stage === "story") {
      const heading = document.getElementById("wrapped-title");
      if (window.matchMedia(compactRecapQuery).matches) {
        heading?.focus({ preventScroll: true });
        heading?.closest(".wrapped")?.scrollIntoView({ block: "start" });
      } else {
        heading?.focus();
      }
    }
    if (stage === "guess") document.getElementById("guess-title")?.focus();
  }, [stage]);
  useEffect(() => {
    if (!auto || held || calm || receiptsOpen || stage !== "story") return;
    const t = setTimeout(() => {
      if (act === 3) setAuto(false);
      else {
        setTitleMotion("chapter");
        setAct(act + 1);
      }
    }, 8000);
    return () => clearTimeout(t);
  }, [auto, held, calm, receiptsOpen, stage, act]);
  useEffect(() => {
    if (stage !== "story" || act !== 3) return;
    const t = setTimeout(() => setBonus(true), 4500);
    return () => clearTimeout(t);
  }, [stage, act]);
  function beginLoad(source: LoadSource, message: string) {
    if (loadInProgress.current) return false;
    loadInProgress.current = true;
    setError(null);
    setLoading(source);
    setBusy(message);
    return true;
  }

  function finishLoad() {
    loadInProgress.current = false;
    setLoading(null);
    setBusy("");
  }

  function loadFilmIndex() {
    if (hasFilmIndex.current) return Promise.resolve();
    filmIndexRequest.current ??= fetchFilmIndex().finally(() => {
      filmIndexRequest.current = null;
      setIndexedReels(null);
    });
    return filmIndexRequest.current;
  }

  async function fetchFilmIndex() {
    setCatalogWarning("");
    setIndexedReels(0);
    const indexRequest = new AbortController();
    try {
      let completed = 0;
      const shards = await Promise.all(
        Array.from({ length: reelCount }, async (_, i) => {
          const url = "/film-index/v1-" + i + ".json";
          request("GET " + url + " ? static metadata, empty body");
          const response = await fetch(url, {
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: indexRequest.signal,
          });
          if (!response.ok) throw Error("Film index unavailable");
          const shard: Catalog = await response.json();
          if (!indexRequest.signal.aborted) setIndexedReels(++completed);
          return shard;
        }),
      );
      const snapshot: Catalog = Object.assign({}, ...shards);
      for (const [id, meta] of Object.entries(starters)) {
        snapshot[id] = { ...snapshot[id], ...meta };
      }
      setCatalog(snapshot);
      hasFilmIndex.current = true;
    } catch {
      indexRequest.abort();
      setCatalogWarning("The full film index was unavailable. Some genres and runtimes may be missing.");
    }
  }

  function applyDiary(
    parsed: Film[],
    username: string | null,
    savedLikes: SavedFilm[] | null,
    savedWatchlist: SavedFilm[],
  ) {
    event("import");
    setProfileUsername(username);
    setFilms(parsed);
    setPeriod(profileUsername && !username && editionFilms(parsed, period).length
      ? period
      : parsed[parsed.length - 1].date.slice(0, 4));
    setLikes(savedLikes);
    setWatchlist(savedWatchlist);
    setGuess(blank);
    setAct(0);
    setHidden([]);
    setReceipts(null);
    setPersona("");
    setCommentary(false);
    setBonus(false);
    setAuto(false);
    if (username) reveal();
    else setStage("guess");
  }

  async function openProfile(username: string) {
    if (!beginLoad("profile", "Reading your public Letterboxd feed…")) return;
    try {
      if (!/^[A-Za-z0-9_]{1,32}$/.test(username)) {
        throw Error("Enter a Letterboxd username using letters, numbers or underscores.");
      }
      const normalized = username.toLowerCase();
      const url = "/api/quick-peek?username=" + encodeURIComponent(normalized);
      request("GET " + url + " · Server requests the public Letterboxd RSS feed.");
      const response = await fetch(url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || typeof data?.feed !== "string") {
        throw Error(typeof data?.error === "string" ? data.error : "The public feed couldn’t be loaded. Try again or upload your diary.");
      }
      const parsed = readLetterboxdFeed(data.feed);
      if (!parsed.length) {
        throw Error("This feed has no recent dated screenings. Upload your diary to build a recap.");
      }
      void loadFilmIndex();
      applyDiary(parsed, normalized, null, []);
    } catch (issue) {
      setError({
        source: "profile",
        text: issue instanceof Error ? issue.message : "The public feed was unavailable.",
      });
    } finally {
      finishLoad();
    }
  }

  async function open(file: File) {
    if (!beginLoad("export", "Opening your export…")) return;
    try {
      let diary = "";
      let reviews = "";
      let savedLikes: SavedFilm[] | null = null;
      let savedWatchlist: SavedFilm[] = [];
      if (file.name.toLowerCase().endsWith(".zip")) {
        const zip = await JSZip.loadAsync(file);
        const paths = Object.keys(zip.files).filter((p) => !p.startsWith("__MACOSX/"));
        const load = async (name: string) => {
          const path = paths.find((p) => p.split("/").pop() === name);
          return path ? (await zip.file(path)?.async("string")) || "" : "";
        };
        const parseSaved = (content: string) =>
          Papa.parse<SavedFilm>(content, {
            header: true,
            skipEmptyLines: true,
          }).data.filter((f) => f.Name);
        const likedPath = paths.find((p) => /(^|\/)likes\/films\.csv$/.test(p));
        if (likedPath) savedLikes = parseSaved(await zip.file(likedPath)!.async("string"));
        savedWatchlist = parseSaved(await load("watchlist.csv"));
        [diary, reviews] = await Promise.all([load("diary.csv"), load("reviews.csv")]);
      } else if (file.name.toLowerCase().endsWith(".csv")) {
        diary = await file.text();
      } else {
        throw Error("Choose a Letterboxd ZIP export or diary.csv.");
      }
      const parsed = readDiary(diary, reviews);
      if (!parsed.length) {
        throw Error("No dated screenings found. Choose an export containing diary.csv.");
      }
      setBusy("Matching films to the catalog…");
      await loadFilmIndex();
      applyDiary(parsed, null, savedLikes, savedWatchlist);
    } catch (issue) {
      setError({
        source: "export",
        text: issue instanceof Error ? issue.message : "Unable to read the export.",
      });
    } finally {
      finishLoad();
    }
  }
  const years = useMemo(
    () => [...new Set(films.map((f) => f.date.slice(0, 4)))].reverse(),
    [films],
  );
  const current = useMemo(() => editionFilms(films, period), [films, period]);
  const earlierPeriod = previousEdition(period);
  useEffect(() => {
    if (
      stage === "story" &&
      act === 3 &&
      measure &&
      !counted.current.has("complete")
    ) {
      counted.current.add("complete");
      const body = JSON.stringify({ event: "complete" });
      setAudit((a) => [...a, "POST /api/events " + body]);
      void fetch("/api/events", {
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: { "Content-Type": "application/json" },
        body,
      }).catch(() => {});
    }
  }, [stage, act, measure]);
  const s = useMemo(() => summarize(current, catalog), [current, catalog]);
  const library = useMemo(() => summarize(films, catalog), [films, catalog]);
  const skins: { name: string; unlocked: boolean; requirement?: string }[] = [
    { name: "35mm", unlocked: true },
    {
      name: "VHS",
      unlocked: library.rewatches >= 3,
      requirement: "Log 3 rewatches",
    },
    {
      name: "Neon Noir",
      unlocked: library.genres.some(
        ([genre, n]) => (genre === "Crime" || genre === "Thriller") && n >= 5,
      ),
      requirement: "Watch 5 crime films or 5 thrillers",
    },
    {
      name: "Technicolor",
      unlocked: library.genres.length >= 8,
      requirement: "Watch films in 8 genres",
    },
    {
      name: "Criterion-clean",
      unlocked: library.reviews.length >= 5,
      requirement: "Write 5 reviews",
    },
    {
      name: "B&W arthouse",
      unlocked:
        films.filter((film) => film.year > 0 && film.year < 1960).length >= 3,
      requirement: "Watch 3 films released before 1960",
    },
    {
      name: "Giallo",
      unlocked: library.genres.some(
        ([genre, n]) => genre === "Horror" && n >= 10,
      ),
      requirement: "Watch 10 horror films",
    },
  ];
  const activeSkin =
    skins.find((option) => option.name === skin && option.unlocked)?.name ??
    "35mm";
  useEffect(() => {
    if (!sound || calm || stage !== "story" || !audio.current) return;
    const stop = playCinemaScore(audio.current, act, s.primary);
    if (typeof navigator.vibrate === "function") navigator.vibrate(12);
    return stop;
  }, [act, calm, sound, stage, s.primary]);
  const previous = useMemo(
    () => (earlierPeriod ? editionFilms(films, earlierPeriod) : []),
    [earlierPeriod, films],
  );
  const prior = useMemo(
    () => summarize(previous, catalog),
    [previous, catalog],
  );
  const words = s.reviews.flatMap(
    (r) => r.toLowerCase().match(/[\p{L}\p{N}’']+/gu) || [],
  );
  const signature = ranked(
    words.filter(
      (w) =>
        w.length > 3 &&
        ![
          "this",
          "that",
          "with",
          "film",
          "movie",
          "have",
          "just",
          "what",
          "from",
          "were",
          "they",
          "there",
          "really",
        ].includes(w),
    ),
  )[0]?.[0];
  const phrases = ranked(
    s.reviews.flatMap((r) => {
      const tokens = r.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
      return tokens.slice(1).map((word, i) => tokens[i] + " " + word);
    }),
  );
  const longest = current.reduce<Film | null>(
    (best, f) => (f.review.length > (best?.review.length || 0) ? f : best),
    null,
  );
  const scores: number[] = [];
  if (guess.total)
    scores.push(
      Math.max(
        0,
        1 -
          Math.abs(+guess.total - current.length) / Math.max(1, current.length),
      ),
    );
  if (guess.average && s.ratings.length)
    scores.push(1 - Math.abs(+guess.average - s.avg) / 4.5);
  if (guess.genre && s.genres.length)
    scores.push(Number(guess.genre === s.genres[0][0]));
  if (guess.month && s.month)
    scores.push(Number(guess.month === months[+s.month - 1]));
  const headlines = [
    current.length + " screenings",
    s.primary,
    signature ? "“" + signature + "”" : s.reviews.length + " reviews",
    scores.length
      ? Math.round((100 * scores.reduce((a, b) => a + b, 0)) / scores.length) +
        "% self-aware"
      : "That’s a wrap",
  ];
  function openReceipts(label: string, films: Film[]) {
    setReceipts({ label, films, open: true });
  }

  function goToAct(next: number) {
    if (next === act) return;
    setTitleMotion("chapter");
    setAct(next);
  }

  function stat(label: string, value: string | number, items: Film[]) {
    return (
      <button
        className="metric"
        onClick={() => openReceipts(label, items)}
      >
        <small>{label}</small>
        <strong>{value}</strong>
        <span>View receipts</span>
      </button>
    );
  }
  function reveal() {
    event("reveal");
    if (
      location.hash.startsWith("#taste=") ||
      new URLSearchParams(location.search).has("invite")
    )
      event("referred-reveal");
    setTitleMotion(null);
    setStage("story");
    setAct(0);
  }
  function periodChange(v: string) {
    setPeriod(v);
    setGuess(blank);
    setStage(profileUsername ? "story" : "guess");
    setAct(0);
    setBonus(false);
    setPersona("");
    setAuto(false);
  }
  function resetRecap() {
    if (loadInProgress.current) return;
    setFilms([]);
    setProfileUsername(null);
    setLikes(null);
    setWatchlist([]);
    setReceipts(null);
    setStage("upload");
    setAuto(false);
    setPersona("");
    setError(null);
    setAudit([]);
    window.scrollTo(0, 0);
  }
  const payload = {
    reviews: current
      .filter((f) => f.review)
      .slice(0, 20)
      .map((f) => ({
        movieName: f.title,
        year: String(f.year),
        rating: f.stars || 0,
        review: f.review,
      })),
  };
  const errorNotice = (source: LoadSource) =>
    error?.source === source && <p className="import-alert" role="alert">{error.text}</p>;
  const indexProgress = loading === "export" ? indexedReels : null;
  const loadStatus = busy && (
    <div className="projection">
      {indexProgress !== null && (
        <progress aria-label="Film index progress" max={reelCount} value={indexProgress} />
      )}
      <span role="status">
        {indexProgress === null ? busy : `Matching films · ${indexProgress} of ${reelCount} reels indexed`}
      </span>
    </div>
  );
  const exportFormatsId = "diary-export-formats";
  const uploadControl = (
    <DiaryUpload
      disabled={!!loading}
      busy={loading === "export"}
      formatsId={exportFormatsId}
      onOpen={(file) => void open(file)}
    />
  );
  const uploadMeta = (
    <DiaryUploadMeta
      formatsId={exportFormatsId}
      status={loading === "export" ? loadStatus : errorNotice("export")}
    />
  );
  const recapSettings = (
    <>
      <label>
        Tone
        <select value={tone} onChange={(e) => setTone(e.target.value)}>
          {tones.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <label>
        Theatre skin
        <select
          aria-label="Theatre skin"
          value={activeSkin}
          onChange={(e) => setSkin(e.target.value)}
        >
          {skins.map(({ name, unlocked, requirement }) => (
            <option key={name} value={name} disabled={!unlocked}>
              {unlocked ? name : name + " · " + requirement}
            </option>
          ))}
        </select>
      </label>
    </>
  );
  return (
    <AtmosphereProvider paused={calm || receiptsOpen || !!busy} skin={activeSkin}>
      <main data-skin={activeSkin} className={"credits " + (calm ? "calm" : "")}>
        <header
          className={
            stage === "upload" ? "site-header site-header-minimal" : "site-header"
          }
        >
          {stage === "upload" ? (
            <nav className="header-links" aria-label="Page sections">
              <span className="edition-pill">2026 Edition</span>
              <a href="#programme-title">In your recap</a>
              <a href="#extras-title">More tools</a>
            </nav>
          ) : (
            <Link className="brand" href="/" onClick={resetRecap}>
              <span className="brand-mark">
                <Reel size={19} aria-hidden="true" />
              </span>
              Letterboxd Wrapped
            </Link>
          )}
          <label
            className="calm-control"
            title={reducedMotion ? "Enabled by your system’s reduced motion preference" : undefined}
          >
            <input
              type="checkbox"
              checked={calm}
              disabled={reducedMotion}
              onChange={(e) => setCalmMode(e.target.checked)}
            />
            Calm mode
          </label>
        </header>
        {stage === "upload" ? (
          <>
            <section
              className="landing search-stage ambient-section"
              aria-labelledby="landing-title"
              onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => {
                event.preventDefault();
                const file = event.dataTransfer.files[0];
                if (!loading && file) void open(file);
              }}
            >
              <AmbientSectionParticles variant="hero" seed="landing" />
              <div className="search-center">
                <div className="search-brand" aria-hidden="true">
                  <span className="brand-mark">
                    <Reel size={21} />
                  </span>
                  <span className="search-edition">2026 EDITION · LOCAL-FIRST</span>
                </div>
                <h1 id="landing-title" className="search-wordmark">
                  Letterboxd <em>Wrapped</em>
                </h1>
                <p className="search-tagline">
                  Every screening. Every star. Your cinema year, unspooled.
                </p>
                <QuickPeek
                  disabled={!!loading}
                  busy={loading === "profile"}
                  status={
                    loading === "profile" ? loadStatus : errorNotice("profile")
                  }
                  secondaryAction={uploadControl}
                  exportMeta={uploadMeta}
                  onLookup={(username) => void openProfile(username)}
                />
              </div>
            </section>
            <section
              className="programme ambient-section"
              aria-labelledby="programme-title"
            >
              <AmbientSectionParticles variant="compact" seed="programme" />
              <h2 id="programme-title">In your recap</h2>
              <ol>
                {acts.map((name, index) => (
                  <li key={name}>
                    <span className="act-number" aria-hidden="true">{actNumbers[index]}</span>
                    <div>
                      <h3>{name}</h3>
                      <p>{programme[index]}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          </>
      ) : (
        <>
          <div className="toolbar">
            <label>
              Edition
              <select
                aria-label="Edition"
                value={period}
                disabled={!!loading}
                onChange={(e) => periodChange(e.target.value)}
              >
                <optgroup label="Annual editions">
                  {[...years, "All time"].map((y) => (
                    <option key={y} value={y}>
                      {profileUsername && y === "All time" ? "All available entries" : y}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Half-year editions">
                  {years
                    .filter((y) => editionFilms(films, y + "-H1").length > 0)
                    .map((y) => (
                      <option key={y} value={y + "-H1"}>
                        {editionLabel(y + "-H1")}
                      </option>
                    ))}
                </optgroup>
                <optgroup label="Monthly Mini-Wrapped">
                  {[...new Set(films.map((f) => f.date.slice(0, 7)))]
                    .reverse()
                    .map((month) => (
                      <option key={month} value={month}>
                        {editionLabel(month)}
                      </option>
                    ))}
                </optgroup>
              </select>
            </label>
            <div className="toolbar-settings-regular">{recapSettings}</div>
            <button className="toolbar-reset" type="button" disabled={!!loading} onClick={resetRecap}>
              {profileUsername ? "Another profile" : "Start over"}
            </button>
            <details className="toolbar-settings-compact">
              <summary>Recap settings</summary>
              <div>{recapSettings}</div>
            </details>
          </div>
          {stage === "guess" ? (
            <section className="panel guess-panel ambient-section">
              {catalogWarning && <p role="alert" className="import-alert">{catalogWarning}</p>}
              <AmbientSectionParticles variant="panel" seed="guess" />
              <p className="edition-note">Before the reveal <span>{editionLabel(period)}</span></p>
              <h1 id="guess-title" tabIndex={-1}>Call your shot.</h1>
              <p>Guess your viewing habits to earn a self-awareness score. Every guess is optional.</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  reveal();
                }}
              >
                <div className="fields">
                  <label>
                    Total screenings
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={guess.total}
                      onChange={(e) =>
                        setGuess({ ...guess, total: e.target.value })
                      }
                    />
                  </label>
                  <label>
                    Average stars
                    <input
                      type="number"
                      min=".5"
                      max="5"
                      step=".01"
                      value={guess.average}
                      onChange={(e) =>
                        setGuess({ ...guess, average: e.target.value })
                      }
                    />
                  </label>
                  {(["genre", "month"] as const).map((k) => (
                    <label key={k}>
                      {k === "genre" ? "Top genre" : "Busiest month"}
                      <select
                        value={guess[k]}
                        onChange={(e) =>
                          setGuess({ ...guess, [k]: e.target.value })
                        }
                      >
                        <option value="">Skip this guess</option>
                        {(k === "genre" ? genres : months).map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
                <button className="primary">Reveal my story</button>
              </form>
            </section>
          ) : (
            <>
              <WrappedCards
                key={"wrapped-" + period}
                films={current}
                edition={profileUsername && period === "All time" ? "All available entries" : editionLabel(period)}
                username={profileUsername}
                summary={s}
                matchingMetadata={indexedReels !== null}
                metadataWarning={catalogWarning}
              />
              {profileUsername && uploadControl}
              <nav className="chapter-reel" aria-label="Chapter reel">
                {acts.map((a, i) => (
                  <button
                    key={a}
                    aria-current={i === act ? "step" : undefined}
                    onClick={() => goToAct(i)}
                  >
                    <span className="act-number" aria-hidden="true">{actNumbers[i]}</span>
                    <span>{a}</span>
                  </button>
                ))}
              </nav>
              <section
                id="story-details"
                className="panel story ambient-section"
                aria-labelledby="story-heading"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (
                    e.target !== e.currentTarget ||
                    (e.key !== "ArrowRight" && e.key !== "ArrowLeft")
                  ) return;
                  e.preventDefault();
                  goToAct(e.key === "ArrowRight" ? Math.min(3, act + 1) : Math.max(0, act - 1));
                }}
                onPointerDown={() => setHeld(true)}
                onPointerUp={() => setHeld(false)}
                onPointerCancel={() => setHeld(false)}
                onPointerLeave={() => setHeld(false)}
                onTouchStart={(e) =>
                  (touch.current = {
                    x: e.touches[0].clientX,
                    y: e.touches[0].clientY,
                  })
                }
                onTouchEnd={(e) => {
                  const dy = e.changedTouches[0].clientY - touch.current.y;
                  if (dy < -70)
                    openReceipts(acts[act], current);
                }}
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const box = e.currentTarget.getBoundingClientRect();
                  const pos = (e.clientX - box.left) / box.width;
                  if (pos < 0.12) goToAct(Math.max(0, act - 1));
                  if (pos > 0.88) goToAct(Math.min(3, act + 1));
                }}
              >
                {indexedReels !== null && (
                  <p className="metadata-note">The film catalog is still loading. Runtime and genre details may change.</p>
                )}
                <AmbientSectionParticles variant="panel" seed="story" />
                <p className="edition-note">
                  Act {actNumbers[act]} <span>{profileUsername ? "Public feed preview" : editionLabel(period)}</span>
                </p>
                <h2
                  id="story-heading"
                  onPointerDown={() => {
                    holdTimer.current = setTimeout(
                      () => setCommentary((v) => !v),
                      650,
                    );
                  }}
                  onPointerUp={() => {
                    if (holdTimer.current) clearTimeout(holdTimer.current);
                  }}
                  onPointerLeave={() => {
                    if (holdTimer.current) clearTimeout(holdTimer.current);
                  }}
                  onPointerCancel={() => {
                    if (holdTimer.current) clearTimeout(holdTimer.current);
                  }}
                  aria-live="polite"
                >
                  <span
                    key={act}
                    className="story-title"
                    data-motion={titleMotion ?? undefined}
                    onAnimationEnd={() => setTitleMotion(null)}
                  >
                    {headlines[act]}
                  </span>
                </h2>
                <p>{lines[tones.indexOf(tone)]}</p>
                <button
                  aria-pressed={commentary}
                  onClick={() => setCommentary(!commentary)}
                >
                  Director’s commentary
                </button>
                {commentary && (
                  <p>
                    {
                      [
                        "Somewhere, a watchlist just got longer.",
                        "The casting department has opinions.",
                        "The review section would like a word.",
                        "Stay seated. There might be more.",
                      ][act]
                    }
                  </p>
                )}
                {act === 0 && (
                  <>
                    <div className="metrics">
                      {stat("Unique films", s.unique.size, current)}
                      {stat(
                        "Known runtime",
                        s.minutes ? s.minutes + " min" : "Unavailable",
                        current.filter((f) => !!catalog[key(f.title, f.year)]),
                      )}
                      {stat(
                        "Average rating",
                        s.ratings.length ? s.avg.toFixed(2) + " ★" : "Unrated",
                        current.filter((f) => f.stars !== null),
                      )}
                      {stat(
                        "Busiest month",
                        s.month ? months[+s.month - 1] : "—",
                        current.filter((f) => f.date.slice(5, 7) === s.month),
                      )}
                    </div>
                    <p>
                      Runtime and genre coverage: {s.matched.length} of{" "}
                      {current.length} screenings.
                    </p>
                    {!profileUsername && previous.length > 0 && (
                      <p>
                        Compared with {editionLabel(earlierPeriod!)}:{" "}
                        {current.length - previous.length >= 0 ? "+" : ""}
                        {current.length - previous.length} screenings ·{" "}
                        {s.ratings.length && prior.ratings.length
                          ? (s.avg - prior.avg).toFixed(2) + " stars"
                          : "rating change unavailable"}{" "}
                        ·{" "}
                        {
                          s.countries.filter(
                            ([c]) => !prior.countries.some(([p]) => p === c),
                          ).length
                        }{" "}
                        new indexed countries.
                      </p>
                    )}
                  </>
                )}
                {act === 1 && (
                  <>
                    <p>
                      {s.runner} energy · {s.rarity} (estimated) · Card #
                      {s.serial}
                    </p>
                    <div className="metrics">
                      {stat(
                        "Cinematic age",
                        s.median || "Unknown",
                        current.filter((f) => f.year),
                      )}
                      {stat(
                        "Top genre",
                        s.genres[0]?.[0] || "Unknown",
                        current.filter((f) =>
                          catalog[key(f.title, f.year)]?.genres.includes(
                            s.genres[0]?.[0],
                          ),
                        ),
                      )}
                      {stat(
                        "Rewatches",
                        s.rewatches,
                        current.filter((f) => f.rewatch),
                      )}
                    </div>
                    <h2>Taste DNA</h2>
                    <div className="axes">
                      {Object.entries(s.axes).map(([k, v]) => (
                        <label key={k}>
                          {k}
                          <meter min="0" max="100" value={v ?? 0} />
                          <span>{v ?? "Unknown"}</span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
                {act === 2 && (
                  <>
                    <div className="metrics">
                      {stat(
                        "Reviews",
                        s.reviews.length,
                        current.filter((f) => f.review),
                      )}
                      {stat(
                        "Four-word reviews",
                        s.reviews.filter(
                          (r) => r.trim().split(/\s+/).length === 4,
                        ).length,
                        current.filter(
                          (f) =>
                            f.review &&
                            f.review.trim().split(/\s+/).length === 4,
                        ),
                      )}
                      {stat(
                        "Average review",
                        s.reviews.length
                          ? Math.round(words.length / s.reviews.length) +
                              " words"
                          : "—",
                        current.filter((f) => f.review),
                      )}
                    </div>
                    <p>
                      {s.reviews.length
                        ? "Cliché bingo · " +
                          countCliches(s.reviews)
                            .map(({ phrase, count }) => phrase + " × " + count)
                            .join(" / ")
                        : profileUsername
                          ? "The public feed had no reviews for these screenings. A ZIP export can include more reviews."
                          : "Import a ZIP containing reviews.csv to explore your writing."}
                    </p>
                    {s.reviews.length > 0 && (
                      <details>
                        <summary>Review DNA</summary>
                        <p>
                          Most repeated phrase ·{" "}
                          {phrases[0]?.[1] > 1
                            ? phrases[0][0]
                            : "No repeated phrase"}
                        </p>
                        {longest &&
                          stat(
                            "Longest review",
                            longest.review.trim().split(/\s+/).length +
                              " words",
                            [longest],
                          )}
                        <p>
                          Four-word review ·{" "}
                          {fourWordReview(current, catalog, tone)}
                        </p>
                        <h3>Monthly review sentiment</h3>
                        <small>
                          Local English word counts, from −1 to +1. Months
                          without recognised words are omitted.
                        </small>
                        {months.map((month, i) => {
                          const tokens =
                            current
                              .filter((f) => +f.date.slice(5, 7) === i + 1)
                              .map((f) => f.review.toLowerCase())
                              .join(" ")
                              .match(/[a-z]+/g) || [];
                          const positive = tokens.filter((w) =>
                            [
                              "love",
                              "loved",
                              "beautiful",
                              "great",
                              "excellent",
                              "wonderful",
                              "amazing",
                              "joy",
                            ].includes(w),
                          ).length;
                          const negative = tokens.filter((w) =>
                            [
                              "hate",
                              "hated",
                              "boring",
                              "bad",
                              "awful",
                              "terrible",
                              "dull",
                              "disappointing",
                            ].includes(w),
                          ).length;
                          return positive + negative > 0 ? (
                            <p key={month}>
                              {month} ·{" "}
                              {(
                                (positive - negative) /
                                (positive + negative)
                              ).toFixed(2)}
                            </p>
                          ) : null;
                        })}
                      </details>
                    )}
                    {!noAI && s.reviews.length > 0 && (
                      <LocalPersona key={period} reviews={s.reviews} />
                    )}
                    {!noAI && payload.reviews.length > 0 && (
                      <details>
                        <summary>Optional server review persona</summary>
                        <p>
                          Send this selection to the site and Google Gemini for
                          analysis.
                        </p>
                        <pre>{JSON.stringify(payload, null, 2)}</pre>
                        <button
                          onClick={async () => {
                            request(
                              "POST /api/analyze-reviews " +
                                JSON.stringify(payload),
                            );
                            try {
                              const r = await fetch("/api/analyze-reviews", {
                                method: "POST",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify(payload),
                              });
                              const data = await r.json();
                              setPersona(
                                r.ok
                                  ? data.persona?.summary ||
                                      data.summary ||
                                      "Analysis unavailable."
                                  : "Server analysis unavailable.",
                              );
                            } catch {
                              setPersona("Connection failed.");
                            }
                          }}
                        >
                          Send displayed reviews
                        </button>
                        <p role="status">{persona}</p>
                      </details>
                    )}
                  </>
                )}
                {act === 3 && (
                  <>
                    <p>
                      {scores.length
                        ? "Score based on " +
                          scores.length +
                          " answered predictions with available diary evidence."
                        : "Your share collection is ready."}
                    </p>
                    <h2>Next year’s quest</h2>
                    <p>
                      Explore the{" "}
                      {[1950, 1960, 1970, 1980, 1990, 2000, 2010].find(
                        (d) =>
                          !current.some(
                            (f) => Math.floor(f.year / 10) * 10 === d,
                          ),
                      ) || 1940}
                      s with a first-time watch.
                    </p>
                  </>
                )}
                {act === 3 && bonus && (
                  <p role="status">
                    Post-credits scene · Longest gap between screenings:{" "}
                    {current.reduce(
                      (max, f, i) =>
                        i
                          ? Math.max(
                              max,
                              Math.round(
                                (Date.parse(f.date) -
                                  Date.parse(current[i - 1].date)) /
                                  86400000,
                              ) - 1,
                            )
                          : 0,
                      0,
                    )}{" "}
                    days.
                  </p>
                )}
                <div className="tools">
                  <button
                    disabled={calm}
                    aria-pressed={sound && !calm}
                    onClick={() => {
                      if (!sound) {
                        audio.current ??= new AudioContext();
                        void audio.current.resume();
                      }
                      setSound(!sound);
                    }}
                  >
                    {sound ? "Mute score" : "Enable score"}
                  </button>
                  <button disabled={!act} onClick={() => goToAct(act - 1)}>
                    ← Back
                  </button>
                  <button disabled={act === 3} onClick={() => goToAct(act + 1)}>
                    Next act →
                  </button>
                  <button
                    disabled={calm}
                    aria-pressed={auto}
                    onClick={() => setAuto(!auto)}
                  >
                    {auto ? "Pause" : "Autoplay"}
                  </button>
                </div>
              </section>
              <DiaryExplorer
                key={"explore" + period}
                films={current}
                catalog={catalog}
                likes={likes}
                watchlist={watchlist}
                onFilm={(f) => openReceipts(f.title, [f])}
              />
              {!profileUsername && (
                <Compare
                  onInvite={() => event("invitation")}
                  key={"crew" + period + JSON.stringify(hidden)}
                  films={current.filter((f) => !hidden.includes(f.id))}
                  catalog={catalog}
                />
              )}
              <ShareStudio
                key={period}
                films={current}
                catalog={catalog}
                period={period}
                act={acts[act]}
                headline={headlines[act]}
                tone={tone}
                calm={calm}
                publicPreview={!!profileUsername}
                hidden={hidden}
                setHidden={setHidden}
                record={request}
                onExport={() => event("export")}
              />
            </>
          )}
        </>
      )}
      <section className="extras" aria-labelledby="extras-title">
        <h2 id="extras-title">More ways to explore your year</h2>
        <div className="extra-tools">
          {stage === "upload" && <CreatorKit />}
          <MiniWrapped films={profileUsername ? [] : films} />
          <TimeCapsule />
          <AwardsSeason films={profileUsername ? [] : films.filter((film) => !hidden.includes(film.id))} />
        </div>
      </section>
      <details className="privacy ambient-section">
        <AmbientSectionParticles variant="compact" seed="privacy" />
        <summary>What left your device</summary>
        <label>
          <input
            type="checkbox"
            checked={measure}
            onChange={(e) => setMeasure(e.target.checked)}
          />{" "}
          Share anonymous usage counts
        </label>
        {" · "}
        <label>
          <input
            type="checkbox"
            checked={noAI}
            onChange={(e) => setNoAI(e.target.checked)}
          />{" "}
          No-AI mode
        </label>
        <p>
          Diaries are processed in memory. The public metadata download is the
          same for every viewer.
        </p>
        <h3>Application requests and payloads</h3>
        {audit.length ? (
          <ul>
            {audit.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        ) : (
          <p>No application requests recorded.</p>
        )}
        <h3>Resources observed by this browser</h3>
        <ul>
          {network.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </details>
      <footer className="site-footer">
        <Ticket size={17} aria-hidden="true" /> Letterboxd Wrapped · An independent year in review for Letterboxd users.
      </footer>
      <dialog
        className="receipts"
        ref={dialog}
        onClose={(e) => {
          if (!e.currentTarget.open) {
            setReceipts((receipt) => receipt && { ...receipt, open: false });
          }
        }}
        onTouchStart={(e) => (touch.current.y = e.touches[0].clientY)}
        onTouchEnd={(e) => {
          if (e.changedTouches[0].clientY - touch.current.y > 80)
            dialog.current?.close();
        }}
        aria-labelledby="receipt-title"
      >
        <div className="receipt-header">
          <h2 id="receipt-title">{receipts?.label}</h2>
          <button onClick={() => dialog.current?.close()}>Close receipts</button>
        </div>
        <ul>
          {receipts?.films.map((f, i) => (
            <li key={i}>
              <div className="receipt-row">
                <strong>{f.title}</strong>
                <span className="receipt-meta">
                  {f.year > 0 && <span>{f.year}</span>}
                  <time dateTime={f.date}>{f.date}</time>
                  {f.stars !== null && <span>{f.stars} ★</span>}
                </span>
              </div>
              {f.review && <p>{f.review}</p>}
            </li>
          ))}
        </ul>
      </dialog>
      </main>
    </AtmosphereProvider>
  );
}
