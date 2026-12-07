import { summarize, type Catalog, type Film } from "./credits";

// Add proposed phrases here with an example in the pull request. Matching is
// case-insensitive and treats punctuation as a word boundary.
export const reviewLexicon = [
  "peak",
  "cinema",
  "mid",
  "me when",
  "absolute cinema",
  "no notes",
  "we are so back",
  "love letter",
  "chef's kiss",
  "changed my life",
  "lives rent free",
  "deserved better",
  "the way",
  "hear me out",
];

export function countCliches(reviews: string[]) {
  const normalize = (review: string) =>
    review
      .toLowerCase()
      .replaceAll("’", "'")
      .replace(/[^\p{L}\p{N}']+/gu, " ")
      .trim();
  const copy = reviews.map(normalize);
  return reviewLexicon.map((phrase) => {
    let count = 0;
    const needle = normalize(phrase);
    for (const review of copy) {
      const words = review.split(" ");
      const size = needle.split(" ").length;
      for (let i = 0; i <= words.length - size; i++) {
        if (words.slice(i, i + size).join(" ") === needle) count++;
      }
    }
    return { phrase, count };
  });
}

export function fourWordReview(films: Film[], catalog: Catalog, tone: string) {
  const stats = summarize(films, catalog);
  const genre = stats.genres[0]?.[0];
  const subject = genre && /^\p{L}+$/u.test(genre) ? genre : "Cinema";
  const verb =
    stats.rewatches > films.length / 4
      ? "returns"
      : (stats.axes.Volatility ?? 0) > 55
        ? "swerves"
        : "lingers";
  const endings = {
    Plain: ["after credits", "on repeat"],
    Wholesome: ["with warmth", "with wonder"],
    "Film Bro": ["in widescreen", "through montage"],
    "Roast Me": ["despite taste", "despite bedtime"],
    Deadpan: ["as documented", "per schedule"],
  };
  const choices = endings[tone as keyof typeof endings] ?? endings.Plain;
  return `${subject} ${verb} ${choices[Number(stats.avg >= 4)]}`;
}
