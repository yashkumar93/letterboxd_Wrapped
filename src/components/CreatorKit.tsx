"use client";

import { useEffect, useState } from "react";
import { ranked } from "@/lib/credits";
import { AmbientSectionParticles } from "./Particles";

type Community = {
  name: string;
  members: number;
  genres: string[];
  archetypes: string[];
};
type Guest = { name: string; genres: string[]; sketch: number[] };

export function CreatorKit({
  decode,
  ambient = true,
}: {
  decode?: (link: string) => Guest;
  ambient?: boolean;
}) {
  const [community, setCommunity] = useState<Community | null>(null);
  const [link, setLink] = useState("");
  const [status, setStatus] = useState("");
  useEffect(() => {
    const hash = location.hash;
    if (!hash.startsWith("#community=") || hash.length > 1800) return;
    try {
      const value = JSON.parse(decodeURIComponent(hash.slice(11)));
      if (
        typeof value.name === "string" &&
        value.name.length <= 50 &&
        Number.isSafeInteger(value.members) &&
        value.members >= 2 &&
        value.members <= 250 &&
        [value.genres, value.archetypes].every(
          (values) =>
            Array.isArray(values) &&
            values.length <= 3 &&
            values.every((v) => typeof v === "string" && v.length <= 60),
        )
      ) {
        setCommunity(value);
      }
    } catch {}
  }, []);
  function saveImage(result: Community) {
    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 900;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#19252e";
    ctx.fillRect(0, 0, 1600, 900);
    ctx.fillStyle = "#ff9975";
    ctx.font = "34px monospace";
    ctx.fillText("LETTERBOXD WRAPPED / COMMUNITY EDITION", 90, 110);
    ctx.fillStyle = "#fff3dc";
    ctx.font = "94px Georgia";
    ctx.fillText(result.name, 90, 280, 1420);
    ctx.font = "48px Georgia";
    ctx.fillText(result.members + " members", 90, 420);
    ctx.fillText(
      "Top genres · " + (result.genres.join(", ") || "Unknown"),
      90,
      530,
      1420,
    );
    ctx.fillText("Archetypes · " + result.archetypes.join(", "), 90, 620, 1420);
    ctx.font = "28px monospace";
    ctx.fillText(location.host, 90, 798);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob),
        anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "community-wrapped.png";
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
    });
  }
  if (!decode && !community) return null;
  return (
    <details
      className={ambient ? "ambient-section" : undefined}
      open={!decode || undefined}
    >
      {ambient && <AmbientSectionParticles variant="compact" seed="creator-kit" />}
      <summary>Creator Kit</summary>
      {decode && (
        <>
          <p>
            Ask members to send you a taste link. Paste the links here to build
            a Community Wrapped. The result shares aggregate genres and
            archetypes.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const links = String(data.get("links"))
                .split(/\s+/)
                .filter(Boolean);
              try {
                if (links.length < 2 || links.length > 250)
                  throw Error("Paste between 2 and 250 taste links.");
                const guests = [
                  ...new Map(
                    links.map((entry) => {
                      const guest = decode(entry);
                      return [guest.sketch.join(","), guest];
                    }),
                  ).values(),
                ];
                if (guests.length < 2)
                  throw Error("Add at least two distinct taste fingerprints.");
                const result = {
                  name:
                    String(data.get("community")).trim().slice(0, 50) ||
                    "Our film club",
                  members: guests.length,
                  genres: ranked(
                    guests.flatMap((guest) => [
                      ...new Set(guest.genres.filter((g) => g.length <= 60)),
                    ]),
                  )
                    .slice(0, 3)
                    .map(([name]) => name),
                  archetypes: ranked(guests.map((guest) => guest.name))
                    .slice(0, 3)
                    .map(([name]) => name),
                };
                setCommunity(result);
                setLink(
                  location.origin +
                    "/#community=" +
                    encodeURIComponent(JSON.stringify(result)),
                );
                setStatus("Community Wrapped is ready.");
              } catch (error) {
                setStatus(
                  error instanceof Error
                    ? error.message
                    : "One of the taste links is invalid.",
                );
              }
            }}
          >
            <label>
              Community name <input name="community" maxLength={50} required />
            </label>
            <label>
              Taste links{" "}
              <textarea name="links" rows={4} maxLength={250000} required />
            </label>
            <button>Build Community Wrapped</button>
          </form>
        </>
      )}
      <p role="status">{status}</p>
      {community && (
        <section>
          <h3>{community.name}</h3>
          <p>
            {community.members} members · {community.genres.join(", ")}
          </p>
          <p>{community.archetypes.join(", ")}</p>
          <button onClick={() => saveImage(community)}>
            Download 16:9 community card
          </button>
          {link && (
            <label>
              Community result link
              <input
                readOnly
                value={link}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
          )}
        </section>
      )}
    </details>
  );
}
