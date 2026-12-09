"use client";

import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, ArrowDownRight, Clapperboard, Download } from "lucide-react";
import type { Film, summarize } from "@/lib/credits";
import { download } from "@/lib/download";
import { posterCell } from "@/lib/posters";

const dateFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeZone: "UTC",
});
const ratingLevels = Array.from({ length: 10 }, (_, i) => (i + 1) / 2);

type Card = {
  theme: string;
  label: string;
  headline: string;
  caption: string;
  detail?: ReactNode;
};

export function WrappedCards({
  films,
  edition,
  username,
  summary,
  matchingMetadata,
  metadataWarning,
}: {
  films: Film[];
  edition: string;
  username: string | null;
  summary: ReturnType<typeof summarize>;
  matchingMetadata: boolean;
  metadataWarning?: string;
}) {
  const [index, setIndex] = useState(0);
  const [opened, setOpened] = useState(false);
  const [direction, setDirection] = useState<"forward" | "backward" | null>(null);
  const lastNavigation = useRef(-Infinity);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState("");
  const cardElement = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const noOfFilms = films.length.toLocaleString("en");
  const knownRuntime = summary.matched.filter((film) => film.minutes > 0).length;
  const hours = Math.floor(summary.minutes / 60);
  const minuteRemainder = summary.minutes % 60;
  const movie = [...summary.unique.values()].sort(
    (a, b) => (b.stars ?? 0) - (a.stars ?? 0) || b.date.localeCompare(a.date),
  )[0];
  const poster = movie && posterCell(movie);
  const ratingBuckets = ratingLevels.map((stars) => ({
    stars,
    count: summary.ratings.filter((rating) => Math.round(rating * 2) / 2 === stars).length,
  }));
  const maxRatingBucket = Math.max(1, ...ratingBuckets.map(({ count }) => count));
  const month = summary.month && new Intl.DateTimeFormat("en", {
    month: "long",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(2000, Number(summary.month) - 1, 1)));
  const cards: Card[] = [
    {
      theme: "box-office",
      label: "Screenings",
      headline: noOfFilms,
      caption: username ? "Screenings in this public preview" : "Screenings in this edition",
      detail: (
        <dl className="wrapped-facts">
          <div><dt>Unique films</dt><dd>{summary.unique.size}</dd></div>
          <div><dt>Rewatches</dt><dd>{summary.rewatches}</dd></div>
        </dl>
      ),
    },
    {
      theme: "after-hours",
      label: "Time watched",
      headline: matchingMetadata ? "Matching…" : knownRuntime ? [hours && `${hours}h`, minuteRemainder && `${minuteRemainder}m`].filter(Boolean).join(" ") : "Runtime unknown",
      caption: matchingMetadata ? "Looking up runtimes in the film catalog." : knownRuntime
        ? `Runtime available for ${knownRuntime} of ${noOfFilms} screenings.`
        : "The film index had no runtimes for these screenings.",
    },
    {
      theme: "marquee",
      label: "Top genres",
      headline: matchingMetadata ? "Matching…" : summary.genres[0]?.[0] || "Genres unknown",
      caption: matchingMetadata ? "Looking up genres in the film catalog." : summary.genres.length ? "Your most-watched genre in the film index." : "The film index had no genres for these screenings.",
      detail: !matchingMetadata && summary.genres.length > 0 && (
        <ol className="wrapped-genres">
          {summary.genres.slice(0, 3).map(([genre, count]) => (
            <li key={genre}><span>{genre}</span><strong>{count}</strong></li>
          ))}
        </ol>
      ),
    },
    {
      theme: "rating-room",
      label: "Your ratings",
      headline: summary.ratings.length ? `${summary.avg.toFixed(2)} ★` : "Unrated",
      caption: summary.ratings.length ? `Average across ${summary.ratings.length} rated screenings.` : "These screenings had no visible star ratings.",
      detail: summary.ratings.length > 0 && (
        <ol className="wrapped-ratings" aria-label="Ratings distribution">
          {ratingBuckets.map(({ stars, count }) => (
            <li key={stars} aria-label={`${stars} stars, ${count} ratings`}>
              <span className="wrapped-rating-track">
                <span style={{ height: `${100 * count / maxRatingBucket}%` }} />
              </span>
              <span>{stars}</span>
            </li>
          ))}
        </ol>
      ),
    },
    {
      theme: "spotlight",
      label: "Film spotlight",
      headline: movie?.title || "No films to spotlight",
      caption: movie?.stars ? `${movie.stars} ★ · Highest rated in this recap` : "Most recent film in this recap",
      detail: poster !== undefined && (
        <span
          className="atlas-poster wrapped-poster"
          aria-hidden="true"
          style={{ backgroundPosition: `-${poster % 16 * 100}px -${Math.floor(poster / 16) * 150}px` }}
        />
      ),
    },
    {
      theme: "credits-roll",
      label: "Viewing personality",
      headline: matchingMetadata ? "Matching…" : summary.primary,
      caption: matchingMetadata ? "Matching your films before choosing a viewing personality." : month ? `Your busiest month in this recap was ${month}.` : "Your viewing personality from the screenings in this recap.",
      detail: <a href="#share-studio">Make a share card <ArrowDownRight size={16} aria-hidden="true" /></a>,
    },
  ];
  const card = cards[index];
  const updatingCard = matchingMetadata && ["after-hours", "marquee", "credits-roll"].includes(card.theme);

  function showCard(next: number, animate = false) {
    const target = Math.min(cards.length - 1, Math.max(0, next));
    if (saving || target === index) return;

    const now = performance.now();
    const canAnimate = animate && now - lastNavigation.current >= 180;
    lastNavigation.current = now;
    setOpened(true);
    setDirection(canAnimate ? (target > index ? "forward" : "backward") : null);
    setIndex(target);
  }

  async function saveCard() {
    const element = cardElement.current;
    if (!element || saving || updatingCard) return;
    setSaving(true);
    setSaveStatus("");
    try {
      const { default: html2canvas } = await import("html2canvas");
      await document.fonts.ready;
      if (!element.isConnected) return;
      const image = await html2canvas(element, {
        backgroundColor: null,
        width: 540,
        height: 675,
        windowWidth: 650,
        scale: 2,
        logging: false,
        onclone: (_, clone) => {
          clone.classList.add("wrapped-card-export");
          const headlineSize = Math.min(94, Math.max(35, 2500 / card.headline.length));
          clone.style.setProperty("--export-headline-size", `${headlineSize}px`);
        },
      });
      const blob = await new Promise<Blob | null>((resolve) => image.toBlob(resolve));
      if (!blob) throw Error("Couldn’t create the image.");
      download(blob, `letterboxd-wrapped-${card.theme}.png`);
      setSaveStatus("Card saved.");
    } catch {
      setSaveStatus("Couldn’t save this card. Try again or use Share Studio.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="wrapped" aria-labelledby="wrapped-title">
      <header className="wrapped-header">
        <div>
          <p className="edition-note">{edition}</p>
          <h1 id="wrapped-title" tabIndex={-1}>{username ? `@${username}’s recap` : "Your year in film"}</h1>
        </div>
        {username && <span className="wrapped-source">Public feed preview</span>}
      </header>
      {username && films.length > 0 && (
        <p className="wrapped-coverage">
          {noOfFilms} recent public screenings, {dateFormat.format(new Date(films[0].date + "T00:00:00Z"))}
          {" to "}{dateFormat.format(new Date(films[films.length - 1].date + "T00:00:00Z"))}.
        </p>
      )}
      <div
        className="wrapped-deck"
        role="group"
        tabIndex={0}
        aria-label="Recap cards. Use the left and right arrow keys to browse."
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            showCard(index + (event.key === "ArrowLeft" ? -1 : 1));
          }
        }}
      >
        <article
          key={index}
          ref={cardElement}
          className="wrapped-card"
          data-card={card.theme}
          data-direction={direction ?? undefined}
          onTouchStart={(event) => {
            const finger = event.touches.length === 1 ? event.touches[0] : null;
            touch.current = finger ? { x: finger.clientX, y: finger.clientY } : null;
          }}
          onTouchCancel={() => { touch.current = null; }}
          onTouchEnd={(event) => {
            const start = touch.current;
            touch.current = null;
            if (!start || event.touches.length || event.changedTouches.length !== 1) return;
            const x = event.changedTouches[0].clientX - start.x;
            const y = event.changedTouches[0].clientY - start.y;
            if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y) * 1.35) {
              showCard(index + (x > 0 ? -1 : 1), true);
            }
          }}
        >
          <div className="wrapped-card-art" aria-hidden="true" />
          <div className="wrapped-card-top">
            <span><Clapperboard size={19} aria-hidden="true" /> Letterboxd Wrapped</span>
            <span>{username ? `${edition} · Public feed preview` : edition}</span>
          </div>
          <div className="wrapped-card-content">
            <div>
              <p className="wrapped-card-label">{card.label}</p>
              <h2
                className="story-title"
                data-motion={!opened && index === 0 ? "opening" : undefined}
                onAnimationEnd={() => setOpened(true)}
              >
                {card.headline}
              </h2>
              <p className="wrapped-card-caption">{card.caption}</p>
            </div>
            {card.detail}
          </div>
        </article>
        <div className="wrapped-controls">
          <button className="wrapped-previous" type="button" onClick={(event) => showCard(index - 1, event.detail > 0)} disabled={saving || index === 0} aria-label="Previous card">
            <ArrowLeft size={19} aria-hidden="true" />
            <span className="wrapped-nav-text" aria-hidden="true">Previous</span>
          </button>
          <div className="wrapped-steps" role="group" aria-label="Choose a recap card">
            {cards.map(({ label }, i) => (
              <button
                type="button"
                key={label}
                aria-label={label}
                aria-current={i === index ? "step" : undefined}
                disabled={saving}
                onClick={() => showCard(i)}
              >
                <span aria-hidden="true">{label}</span>
              </button>
            ))}
          </div>
          <p role="status" className="wrapped-count">{index + 1} of {cards.length}<span className="sr-only">. {card.label}</span></p>
          <button className="wrapped-next" type="button" onClick={(event) => showCard(index + 1, event.detail > 0)} disabled={saving || index === cards.length - 1} aria-label="Next card">
            <span className="wrapped-nav-text" aria-hidden="true">Next</span>
            <ArrowRight size={19} aria-hidden="true" />
          </button>
          <div className="wrapped-actions">
            <a className="help" href="#story-details">See detailed analytics <ArrowDownRight size={16} aria-hidden="true" /></a>
            <button type="button" disabled={saving || updatingCard} onClick={() => void saveCard()}>
              <Download size={16} aria-hidden="true" /> {saving ? "Saving card" : "Save this card"}
            </button>
          </div>
        </div>
        {saveStatus && <p role="status" className="wrapped-save-status">{saveStatus}</p>}
        {matchingMetadata && <p role="status" className="metadata-note">Matching genres and runtimes…</p>}
        {metadataWarning && <p role="alert" className="metadata-note">{metadataWarning}</p>}
      </div>
    </section>
  );
}
