import { isDiaryDate, key, type Film } from "./credits";

export function readLetterboxdFeed(feed: string): Film[] {
  const xml = new DOMParser().parseFromString(feed, "text/xml");
  const channel = xml.querySelector("rss > channel");
  if (!channel || xml.querySelector("parsererror")) {
    throw Error("Letterboxd returned a feed we couldn’t read. Try again or upload your diary.");
  }

  const seen = new Set<string>();
  const reviewTemplate = document.createElement("template");
  return Array.from(channel.querySelectorAll(":scope > item"))
    .flatMap((item) => {
      const values = new Map(
        Array.from(item.children, (node) => [node.localName, node.textContent?.trim() || ""]),
      );
      const title = values.get("filmTitle");
      const date = values.get("watchedDate");
      const guid = values.get("guid");
      if (!title || !date || !isDiaryDate(date) || (guid && seen.has(guid))) {
        return [];
      }
      if (guid) seen.add(guid);

      const rawYear = values.get("filmYear") || "";
      const year = /^\d{4}$/.test(rawYear) ? Number(rawYear) : 0;
      const rating = Number(values.get("memberRating"));
      let review = "";
      if (guid?.startsWith("letterboxd-review-")) {
        reviewTemplate.innerHTML = values.get("description") || "";
        reviewTemplate.content.querySelectorAll("script, style").forEach((node) => node.remove());
        review = Array.from(reviewTemplate.content.childNodes, (node) => node.textContent)
          .filter(Boolean)
          .join(" ")
          .trim();
      }

      return [{
        id: key(title, year),
        title,
        year,
        date,
        stars: rating >= 0.5 && rating <= 5 ? rating : null,
        rewatch: values.get("rewatch")?.toLowerCase() === "yes",
        review,
      }];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}
