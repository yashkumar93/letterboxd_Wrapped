"use client";
import { useState, useEffect, useRef } from "react";
import { Clipboard, Download, Share2 } from "lucide-react";
import { paintPoster, posterCell } from "@/lib/posters";
import { recordCredits } from "@/lib/credits-video";
import { fourWordReview } from "@/lib/review-voice";
import JSZip from "jszip";
import { type Film, type Catalog, summarize, ranked } from "@/lib/credits";
import { AmbientSectionParticles } from "@/components/Particles";
import { download } from "@/lib/download";

const formats = {
  "9:16": [900, 1600],
  "4:5": [960, 1200],
  "1:1": [1080, 1080],
  "16:9": [1600, 900],
};
const kinds = [
  "Trading card",
  "Year one-sheet",
  "The receipt",
  "Four favorites",
  "Story frame",
  "Rating skyline",
  "Profile badge",
  "Stat sticker",
  "Color of the year",
  "Bingo card",
  "Trailer",
  "End credits",
] as const;
type Kind = (typeof kinds)[number];
type Props = {
  films: Film[];
  catalog: Catalog;
  period: string;
  act: string;
  headline: string;
  tone: string;
  calm: boolean;
  publicPreview: boolean;
  hidden: string[];
  setHidden: (ids: string[]) => void;
  record: (request: string) => void;
  onExport: () => void;
};
export function ShareStudio({
  films,
  catalog,
  period,
  act,
  headline,
  tone,
  calm,
  publicPreview,
  record,
  hidden,
  setHidden,
  onExport,
}: Props) {
  const [atlas, setAtlas] = useState<HTMLImageElement | null>(null);
  const [working, setWorking] = useState(false);
  const preview = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const im = new Image();
    im.onload = () => setAtlas(im);
    im.src = "/poster-atlas.jpg";
    return () => {
      im.onload = null;
    };
  }, []);
  const [kind, setKind] = useState<Kind>("Trading card");
  const [ratio, setRatio] = useState<keyof typeof formats>("4:5");
  const [selected, setSelected] = useState<string[] | null>(null);
  const [status, setStatus] = useState("");
  const [tilt, setTilt] = useState(false);
  useEffect(() => {
    const el = preview.current;
    if (!el) return;
    el.style.transform = "";
    if (!tilt || calm) return;
    let visible = false;
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    visibility.observe(el);
    const move = (e: DeviceOrientationEvent) => {
      if (visible && !document.hidden)
        el.style.transform =
          "perspective(1200px) rotateY(" +
          Math.max(-8, Math.min(8, (e.gamma || 0) / 3)) +
          "deg)";
    };
    window.addEventListener("deviceorientation", move);
    return () => {
      window.removeEventListener("deviceorientation", move);
      visibility.disconnect();
      el.style.transform = "";
    };
  }, [tilt, calm]);
  const [link, setLink] = useState("");
  const safe = films.filter((f) => !hidden.includes(f.id));
  const stats = summarize(safe, catalog);
  const options = [...new Map(films.map((f) => [f.id, f])).values()];
  const favorites = (
    selected ??
    [...stats.unique.values()]
      .sort((a, b) => (b.stars || 0) - (a.stars || 0))
      .slice(0, 4)
      .map((f) => f.id)
  ).flatMap((id) => stats.unique.get(id) || []);
  const [width, height] = formats[ratio];
  const joke =
    tone === "Plain"
      ? "End of programme."
      : tone === "Roast Me"
        ? "The watchlist survived another year."
        : tone === "Film Bro"
          ? "Best seen in 70mm."
          : tone === "Wholesome"
            ? "Save a seat for next year."
            : "The credits were also watched.";
  function artwork(type: Kind) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw Error("Canvas unavailable");
    const c = context;
    const paper = type === "The receipt",
      sticker = type === "Stat sticker";
    const theme = getComputedStyle(preview.current ?? document.documentElement);
    const display = theme.getPropertyValue("--display");
    const body = theme.getPropertyValue("--body");
    const ink = paper ? "#2d222e" : theme.getPropertyValue("--ink");
    const accent = paper ? "#8b415d" : theme.getPropertyValue("--accent");
    const surface = theme.getPropertyValue("--card");
    const control = theme.getPropertyValue("--control");
    const margin = width * 0.065,
      usable = width - 2 * margin;
    if (!sticker) {
      c.fillStyle = paper ? "#f8efdf" : surface;
      c.fillRect(0, 0, width, height);
    }
    if (type === "Trading card") {
      const glint = c.createLinearGradient(0, 0, width, height);
      const hue = Number(stats.serial) % 360;
      glint.addColorStop(0, "hsla(" + hue + ",65%,58%,.28)");
      glint.addColorStop(0.45, "transparent");
      glint.addColorStop(0.52, "hsla(" + ((hue + 80) % 360) + ",65%,62%,.15)");
      glint.addColorStop(1, "transparent");
      c.fillStyle = glint;
      c.fillRect(0, 0, width, height);
    }
    if (sticker) {
      c.fillStyle = surface;
      c.fillRect(margin / 2, height * 0.22, width - margin, height * 0.56);
    }
    function line(
      value: string,
      y: number,
      size: number,
      color = ink,
      font = display,
      x = margin,
      max = usable,
    ) {
      c.fillStyle = color;
      c.font = size + "px " + font;
      let fitted = value;
      while (
        fitted.length &&
        c.measureText(fitted + (fitted.length < value.length ? "…" : ""))
          .width > max
      )
        fitted = fitted.slice(0, -1);
      c.fillText(fitted + (fitted.length < value.length ? "…" : ""), x, y);
    }
    const unit = Math.min(width, height);
    if (!sticker)
      line(
        "Letterboxd Wrapped / " + period,
        height * 0.09,
        unit * 0.032,
        accent,
        body,
      );
    const title =
      type === "Trading card" ||
      type === "Year one-sheet" ||
      type === "Profile badge"
        ? stats.primary
        : type === "Story frame"
          ? act
          : type;
    line(title, height * 0.27, unit * 0.084);
    const filmsLine =
      safe.length + " screenings  /  " + stats.unique.size + " films";
    const lines: string[] = [];
    if (type === "Trading card") {
      lines.push(
        stats.rarity + " · estimated  /  #" + stats.serial,
        stats.runner + " energy",
        ...favorites.map((f) => f.title),
      );
      const values = Object.values(stats.axes),
        cx = width * 0.75,
        cy = height * 0.6,
        r = unit * 0.13;
      for (const scale of [1, 0.66, 0.33]) {
        c.beginPath();
        values.forEach((_, i) => {
          const angle = (i * 2 * Math.PI) / values.length - Math.PI / 2;
          const x = cx + Math.cos(angle) * r * scale,
            y = cy + Math.sin(angle) * r * scale;
          if (i) c.lineTo(x, y);
          else c.moveTo(x, y);
        });
        c.closePath();
        c.strokeStyle = "#ac839d";
        c.stroke();
      }
      c.beginPath();
      values.forEach((v, i) => {
        const angle = (i * 2 * Math.PI) / values.length - Math.PI / 2;
        const x = cx + (Math.cos(angle) * r * (v || 0)) / 100,
          y = cy + (Math.sin(angle) * r * (v || 0)) / 100;
        if (i) c.lineTo(x, y);
        else c.moveTo(x, y);
      });
      c.closePath();
      c.fillStyle = accent;
      c.fill();
      favorites.forEach((f, i) =>
        paintPoster(
          c,
          atlas,
          f,
          margin + i * unit * 0.095,
          height * 0.715,
          unit * 0.085,
          unit * 0.1275,
        ),
      );
    } else if (type === "Bingo card") {
      const cells: [string, boolean][] = [
        ["Rewatch", stats.rewatches > 0],
        ["Five stars", safe.some((f) => f.stars === 5)],
        ["Silent era", safe.some((f) => f.year > 0 && f.year < 1930)],
        ["First run", safe.some((f) => f.year === +f.date.slice(0, 4))],
        [
          "Four words",
          stats.reviews.some((r) => r.trim().split(/\s+/).length === 4),
        ],
        ...[
          "Drama",
          "Comedy",
          "Horror",
          "Music",
          "Thriller",
          "Action",
          "Animation",
          "Crime",
          "Fantasy",
          "War",
          "Romance",
          "Mystery",
          "History",
          "Family",
          "Western",
        ].map((g): [string, boolean] => [
          g,
          stats.genres.some(([name]) => name === g),
        ]),
        ...["1950", "1960", "1970", "1980", "1990"].map(
          (d): [string, boolean] => [
            d + "s",
            safe.some((f) => Math.floor(f.year / 10) * 10 === +d),
          ],
        ),
      ];
      cells.forEach(([name, hit], i) => {
        const w = usable / 5,
          h = height * 0.085,
          x = margin + (i % 5) * w,
          y = height * 0.31 + Math.floor(i / 5) * h;
        c.fillStyle = hit ? "#77465e" : control;
        c.fillRect(x, y, w - 3, h - 3);
        line(
          (hit ? "✓ " : "") + name,
          y + h * 0.57,
          unit * 0.018,
          ink,
          body,
          x + 4,
          w - 10,
        );
      });
    } else if (type === "Color of the year") {
      const sampler = document.createElement("canvas");
      sampler.width = 8;
      sampler.height = 8;
      const sc = sampler.getContext("2d");
      const counts = new Map<string, number>();
      const entries: { f: Film; hue: number }[] = [];
      if (sc && atlas)
        for (const f of stats.unique.values()) {
          if (posterCell(f) === undefined) continue;
          paintPoster(sc, atlas, f, 0, 0, 8, 8);
          const data = sc.getImageData(0, 0, 8, 8).data;
          let hue = 0;
          for (let i = 0; i < data.length; i += 4) {
            const rgb = [data[i], data[i + 1], data[i + 2]];
            if (Math.max(...rgb) - Math.min(...rgb) < 25) continue;
            const color =
              "#" +
              rgb
                .map((v) =>
                  Math.min(255, Math.round(v / 48) * 48)
                    .toString(16)
                    .padStart(2, "0"),
                )
                .join("");
            counts.set(color, (counts.get(color) || 0) + 1);
            hue += Math.atan2(
              Math.sqrt(3) * (rgb[1] - rgb[2]),
              2 * rgb[0] - rgb[1] - rgb[2],
            );
          }
          entries.push({ f, hue });
        }
      const color = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
      if (color) {
        c.fillStyle = color;
        c.fillRect(margin, height * 0.34, usable, height * 0.18);
        line(color.toUpperCase(), height * 0.6, unit * 0.05);
        entries
          .sort((a, b) => a.hue - b.hue)
          .slice(0, 16)
          .forEach(({ f }, i) =>
            paintPoster(
              c,
              atlas,
              f,
              margin + (i * usable) / 16,
              height * 0.64,
              usable / 16,
              (usable / 16) * 1.5,
            ),
          );
      } else lines.push("No indexed poster colours");
    } else if (type === "Trailer" || type === "End credits") {
      lines.push(
        type === "Trailer"
          ? "A trailer for " + period
          : "In order of appearance",
        ...safe.slice(0, 4).map((f) => f.title),
      );
    } else if (type === "Year one-sheet") {
      const director = ranked(stats.matched.map((m) => m.director))[0]?.[0],
        cast = ranked(stats.matched.flatMap((m) => m.cast))
          .slice(0, 3)
          .map(([name]) => name);
      lines.push(
        "A film in " + safe.length + " screenings",
        director ? "Directed by " + director : "An independent production",
        cast.length ? "Starring " + cast.join(", ") : "Starring your diary",
        stats.minutes + " indexed minutes",
        "Rated R for " + (stats.rewatches ? "Rewatches" : "Reflection"),
      );
    } else if (type === "Four favorites") {
      favorites.forEach((f, i) => {
        const x = margin + (i % 2) * usable * 0.51,
          y = height * (0.34 + Math.floor(i / 2) * 0.18);
        c.fillStyle = ["#483649", "#614047", "#3e4850", "#544463"][i];
        c.fillRect(x, y, usable * 0.48, height * 0.15);
        paintPoster(c, atlas, f, x, y, usable * 0.14, height * 0.15);
        line(
          f.title,
          y + height * 0.08,
          unit * 0.03,
          ink,
          display,
          x + usable * 0.15,
          usable * 0.32,
        );
        line(
          String(f.year || ""),
          y + height * 0.12,
          unit * 0.022,
          ink,
          "monospace",
          x + 12,
        );
      });
    } else if (type === "Rating skyline") {
      for (let i = 1; i <= 10; i++) {
        const n = stats.ratings.filter((v) => v === i / 2).length;
        const h =
          (height * 0.38 * n) /
          Math.max(
            1,
            ...Array.from(
              { length: 10 },
              (_, j) => stats.ratings.filter((v) => v === (j + 1) / 2).length,
            ),
          );
        const x = margin + (usable * (i - 1)) / 10;
        c.fillStyle = accent;
        c.fillRect(x, height * 0.72 - h, usable * 0.075, h);
        line(String(i / 2), height * 0.76, unit * 0.023, ink, "monospace", x);
      }
    } else if (type === "Story frame") {
      lines.push(hidden.length ? stats.primary : headline, filmsLine);
      if (act === "Your Voice") lines.push(fourWordReview(safe, catalog, tone));
    } else if (type === "Profile badge")
      lines.push(period, stats.rarity + " · estimated", filmsLine);
    else if (sticker) {
      lines.push(filmsLine);
      if (publicPreview) lines.push("Public feed preview");
    }
    else
      lines.push(
        "ADMIT ONE",
        filmsLine,
        stats.minutes + " indexed minutes",
        stats.rewatches + " repeat visits",
        stats.ratings.length
          ? stats.avg.toFixed(2) + " stars on average"
          : "No ratings",
        "Thank you, come again.",
      );
    lines.forEach((v, i) =>
      line(
        v,
        height * (0.385 + i * 0.065),
        unit * 0.036,
        ink,
        body,
        margin,
        type === "Trading card" && i >= 2 ? usable * 0.6 : usable,
      ),
    );
    if (!sticker) {
      line(joke, height * 0.87, unit * 0.031, accent);
      line(publicPreview ? "Public feed preview" : location.host, height * 0.94, unit * 0.024, ink, body);
    }
    return canvas;
  }
  const blob = (canvas: HTMLCanvasElement) =>
    new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(Error("PNG unavailable")))),
    );
  async function action(mode: string) {
    setWorking(true);
    try {
      if (mode === "Save video") {
        const video = await recordCredits(
          safe,
          catalog,
          kind,
          stats.primary,
          period,
          [width, height],
          setStatus,
        );
        download(
          video,
          "letterboxd-wrapped-" +
            kind +
            (video.type.includes("mp4") ? ".mp4" : ".webm"),
        );
      } else if (mode === "Save all") {
        const zip = new JSZip();
        for (const type of kinds)
          zip.file(type + ".png", await blob(artwork(type)));
        download(
          await zip.generateAsync({ type: "blob" }),
          "letterboxd-wrapped-" + period + ".zip",
        );
      } else if (mode === "Create preview link") {
        const payload = {
          period,
          primary: stats.primary,
          films: safe.length,
          serial: stats.serial,
        };
        record("POST /api/share " + JSON.stringify(payload));
        const res = await fetch("/api/share", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok)
          throw Error("Preview links require a configured signing key.");
        setLink(
          location.origin +
            "/api/share?card=" +
            encodeURIComponent((await res.json()).card),
        );
      } else {
        const png = await blob(artwork(kind));
        const file = new File([png], "letterboxd-wrapped-" + kind + ".png", {
          type: "image/png",
        });
        if (mode === "Copy PNG")
          await navigator.clipboard.write([
            new ClipboardItem({ "image/png": png }),
          ]);
        else if (
          mode === "Share PNG" &&
          navigator.canShare?.({ files: [file] })
        )
          await navigator.share({ files: [file] });
        else download(png, file.name);
      }
      onExport();
      setStatus("Ready · " + mode);
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Export unavailable");
    } finally {
      setWorking(false);
    }
  }
  useEffect(() => {
    const canvas = preview.current;
    if (!canvas) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const context = canvas.getContext("2d");
      context?.clearRect(0, 0, width, height);
      context?.drawImage(artwork(kind), 0, 0);
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  });

  return (
    <section id="share-studio" className="studio ambient-section" aria-labelledby="share-studio-title">
      <AmbientSectionParticles variant="panel" seed="share-studio" />
      <h2 id="share-studio-title">Share Studio</h2>
      <div className="studio-layout">
        <div className="studio-settings">
          <div className="tools">
            <label>
              Design
              <select
                aria-label="Design"
                value={kind}
                onChange={(e) => setKind(e.target.value as Kind)}
              >
                {kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Aspect ratio
              <select
                aria-label="Aspect ratio"
                value={ratio}
                onChange={(e) => setRatio(e.target.value as keyof typeof formats)}
              >
                {Object.keys(formats).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
          <details>
            <summary>Choose favorites and hide titles</summary>
            {options.map((f) => (
              <div className="choice" key={f.id}>
                <span>
                  {f.title} ({f.year})
                </span>
                <label>
                  <input
                    type="checkbox"
                    checked={favorites.some((v) => v.id === f.id)}
                    disabled={hidden.includes(f.id)}
                    onChange={(e) => {
                      const ids = favorites.map((v) => v.id);
                      setSelected(
                        e.target.checked
                          ? [...ids.slice(-3), f.id]
                          : ids.filter((id) => id !== f.id),
                      );
                    }}
                  />{" "}
                  Favorite
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={hidden.includes(f.id)}
                    onChange={(e) => {
                      setHidden(
                        e.target.checked
                          ? [...hidden, f.id]
                          : hidden.filter((id) => id !== f.id),
                      );
                      setLink("");
                    }}
                  />{" "}
                  Hide
                </label>
              </div>
            ))}
          </details>
          {typeof DeviceOrientationEvent !== "undefined" && (
            <button
              aria-pressed={tilt && !calm}
              disabled={calm}
              onClick={async () => {
                try {
                  const device =
                    DeviceOrientationEvent as typeof DeviceOrientationEvent & {
                      requestPermission?: () => Promise<string>;
                    };
                  if (
                    !tilt &&
                    device.requestPermission &&
                    (await device.requestPermission()) !== "granted"
                  )
                    return;
                  setTilt(!tilt);
                } catch {
                  setStatus("Motion sensor unavailable.");
                }
              }}
            >
              Motion tilt
            </button>
          )}
        </div>
        <div className="preview-well">
          <h3>Preview</h3>
          <div
            className="preview-frame"
            style={{ width: (560 * width) / height }}
            onPointerMove={(e) => {
              const canvas = preview.current;
              if (calm || e.pointerType !== "mouse" || !canvas) return;
              const box = e.currentTarget.getBoundingClientRect();
              const angle = ((e.clientX - box.left) / box.width) * 10 - 5;
              canvas.style.transform = `perspective(1200px) rotateY(${angle}deg)`;
            }}
            onPointerLeave={() => {
              if (preview.current) preview.current.style.transform = "";
            }}
          >
            <canvas
              className="preview"
              role="img"
              aria-label={
                kind + " preview for " + period + ", " + safe.length + " screenings"
              }
              width={width}
              height={height}
              ref={preview}
            />
          </div>
        </div>
        <div className="studio-actions">
          <div className="tools studio-primary-actions">
            <button type="button" className="primary" disabled={working} onClick={() => action("Save PNG")}>
              <Download size={16} aria-hidden="true" /> Save PNG
            </button>
            <button type="button" disabled={working} onClick={() => action("Copy PNG")}>
              <Clipboard size={16} aria-hidden="true" /> Copy PNG
            </button>
            <button type="button" disabled={working} onClick={() => action("Share PNG")}>
              <Share2 size={16} aria-hidden="true" /> Share PNG
            </button>
          </div>
          <details className="studio-more-actions">
            <summary>More export options</summary>
            <div className="tools">
              <button type="button" disabled={working} onClick={() => action("Save all")}>Save all</button>
              {!publicPreview && (
                <button type="button" disabled={working} onClick={() => action("Create preview link")}>Create preview link</button>
              )}
              {!publicPreview && (kind === "Trailer" || kind === "End credits") && process.env.NEXT_PUBLIC_ENABLE_VIDEO !== "false" && (
                <button type="button" disabled={working} onClick={() => action("Save video")}>Save video</button>
              )}
            </div>
          </details>
          <small>
            {publicPreview
              ? "Share cards show that the stats came from a recent public feed."
              : "Preview links send the period, archetype, screening count and card serial to this site."}
          </small>
          {link && (
            <p>
              <a href={link}>{link}</a>
            </p>
          )}
          <p role="status">{status}</p>
        </div>
      </div>
    </section>
  );
}
