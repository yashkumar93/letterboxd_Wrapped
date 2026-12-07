import type { Film } from "./credits";

export function editionLabel(period: string, locale = "en") {
  if (period === "All time") return "Cinema Autobiography";
  if (period.endsWith("-H1")) return period.slice(0, 4) + " Half-Year Wrapped";
  if (/^\d{4}-\d{2}$/.test(period)) {
    return new Intl.DateTimeFormat(locale, {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(period + "-01"));
  }
  return period;
}

export function editionFilms(films: Film[], period: string) {
  if (period === "All time") return films;
  if (period.endsWith("-H1")) {
    const year = period.slice(0, 4);
    return films.filter(
      (film) => film.date >= year + "-01-01" && film.date < year + "-07-01",
    );
  }
  return films.filter((film) => film.date.startsWith(period + "-"));
}

export function previousEdition(period: string) {
  if (period === "All time") return null;
  return +period.slice(0, 4) - 1 + period.slice(4);
}
