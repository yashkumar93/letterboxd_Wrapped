"use client";

import { useState } from "react";
import boundaries from "@/lib/passport-map.json";
import { key, ranked, type Catalog, type Film } from "@/lib/credits";

export function CinemaPassport({
  films,
  catalog,
}: {
  films: Film[];
  catalog: Catalog;
}) {
  const [country, setCountry] = useState("");
  const [usualLanguage, setUsualLanguage] = useState("");
  const screenings = films.map((film) => ({
    film,
    meta: catalog[key(film.title, film.year)],
  }));
  const productionCodes = (meta: (typeof screenings)[number]["meta"]) =>
    meta?.countries?.length
      ? meta.countries
      : meta?.country
        ? [meta.country]
        : [];
  const countries = ranked(
    screenings.flatMap(({ meta }) => productionCodes(meta)),
  );
  const counts = new Map(countries);
  const languageNames = new Intl.DisplayNames(["en"], { type: "language" });
  const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
  const languages = ranked(
    screenings
      .map(({ meta }) => meta?.language ?? "")
      .filter((code) => /^[a-z]{2,3}$/.test(code)),
  );
  const languageCount = languages.reduce((sum, [, n]) => sum + n, 0);
  const otherLanguage =
    languageCount -
    (languages.find(([code]) => code === usualLanguage)?.[1] ?? 0);
  const selected = screenings.filter(({ meta }) =>
    productionCodes(meta).includes(country),
  );

  return (
    <section aria-labelledby="passport-title">
      <h3 id="passport-title">Cinema Passport</h3>
      <svg
        viewBox="0 0 360 147"
        className="passport-map"
        role="img"
        aria-label="World map highlighting countries that produced films in this diary selection"
      >
        {boundaries.map(({ code, name, path }) => (
          <path
            key={name}
            d={path}
            fillRule="evenodd"
            data-visited={counts.has(code)}
            data-selected={country === code}
          >
            <title>
              {name} · {counts.get(code) ?? 0} screenings
            </title>
          </path>
        ))}
      </svg>
      <div className="passport-stamps" aria-label="Production country stamps">
        {countries.map(([code, count]) => (
          <button
            key={code}
            aria-pressed={country === code}
            onClick={() => setCountry(country === code ? "" : code)}
          >
            <strong>
              {/^[A-Z]{2}$/.test(code) ? regionNames.of(code) : code}
            </strong>
            <small>
              {count} {count === 1 ? "screening" : "screenings"}
            </small>
          </button>
        ))}
        {countries.length === 0 && (
          <p>
            No production countries in the local catalog for this selection.
          </p>
        )}
      </div>
      {country && (
        <ul>
          {selected.map(({ film }, i) => (
            <li key={i}>
              {film.title} · {film.date}
            </li>
          ))}
        </ul>
      )}
      <p>
        Original languages ·{" "}
        {languages
          .map(([code, n]) => `${languageNames.of(code)} × ${n}`)
          .join(" · ") || "Unknown"}
      </p>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setUsualLanguage(
            String(new FormData(event.currentTarget).get("language"))
              .trim()
              .toLowerCase(),
          );
        }}
      >
        <label>
          Your usual viewing language code (e.g. en, hi, ko)
          <input name="language" pattern="[A-Za-z]{2,3}" required />
        </label>
        <button>Calculate Subtitle Stamina</button>
      </form>
      {usualLanguage && (
        <p role="status">
          {languageCount
            ? `Subtitle Stamina · ${Math.round((otherLanguage / languageCount) * 100)}% (${otherLanguage} of ${languageCount} screenings with indexed languages)`
            : "Subtitle Stamina unavailable."}{" "}
          The score uses original language as its proxy.
        </p>
      )}
      <small>Map boundaries by Natural Earth.</small>
    </section>
  );
}
