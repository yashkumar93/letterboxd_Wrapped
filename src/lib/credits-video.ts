import { type Film, type Catalog, key } from "./credits";
export async function recordCredits(
  films: Film[],
  catalog: Catalog,
  chapter: string,
  identity: string,
  period: string,
  frame: [number, number],
  onProgress: (value: string) => void,
) {
  if (
    process.env.NEXT_PUBLIC_ENABLE_VIDEO === "false" ||
    !window.MediaRecorder ||
    !HTMLCanvasElement.prototype.captureStream
  )
    throw Error("Video export is unavailable in this browser.");
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = frame;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Video canvas unavailable.");
  const stream = canvas.captureStream(24);
  const mime = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/mp4",
  ].find((type) => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(
    stream,
    mime ? { mimeType: mime } : undefined,
  );
  const chunks: BlobPart[] = [];
  const end = new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = () =>
      resolve(new Blob(chunks, { type: recorder.mimeType }));
    recorder.onerror = () => reject(Error("Video encoding failed."));
  });
  const duration =
    chapter === "Trailer"
      ? 32
      : Math.max(32, Math.min(120, films.length * 0.7));
  const w = canvas.width,
    h = canvas.height,
    size = Math.min(w, h) * 0.065;
  const top = [...films]
    .sort((a, b) => (b.stars || 0) - (a.stars || 0))
    .slice(0, 4)
    .map((f) => f.title);
  const cards = [
    period + " in cinema",
    films.length + " screenings",
    ...top,
    "Rated R for Rewatches",
    identity,
  ];
  function centered(value: string, y: number, fontSize: number, color: string) {
    ctx!.fillStyle = color;
    ctx!.textAlign = "center";
    ctx!.font = fontSize + "px Georgia";
    ctx!.fillText(value, w / 2, y, w * 0.86);
  }
  let timer: ReturnType<typeof setInterval> | undefined;
  try {
    recorder.start();
    const start = performance.now();
    let last = -1;
    const draw = () => {
      const t = Math.min(duration, (performance.now() - start) / 1000);
      ctx.fillStyle = "#18242e";
      ctx.fillRect(0, 0, w, h);
      if (chapter === "Trailer") {
        const scene = Math.min(
          cards.length - 1,
          Math.floor((t / duration) * cards.length),
        );
        centered(cards[scene], h * 0.52, size, "#fff3dc");
      } else {
        const gap = size * 1.7;
        const offset = h - (t / duration) * (h + films.length * gap);
        const first = Math.max(0, Math.floor(-offset / gap));
        const stop = Math.min(films.length, first + Math.ceil(h / gap) + 1);
        for (let i = first; i < stop; i++) {
          const f = films[i],
            m = catalog[key(f.title, f.year)],
            y = offset + i * gap;
          centered(f.title, y, size * 0.72, "#fff3dc");
          centered(
            [f.year, m?.director, m?.country].filter(Boolean).join(" · "),
            y + size * 0.55,
            size * 0.33,
            "#f6b297",
          );
        }
      }
      ctx.fillStyle = "#18242e";
      ctx.fillRect(0, 0, w, h * 0.12);
      centered(
        "C R E D I T S   /   " + period,
        h * 0.075,
        size * 0.43,
        "#ff9975",
      );
      centered(location.host, h * 0.96, size * 0.29, "#fff3dc");
      if (Math.floor(t) !== last) {
        last = Math.floor(t);
        onProgress("Rendering " + last + " / " + duration + " seconds");
      }
      if (t >= duration && recorder.state === "recording") recorder.stop();
    };
    draw();
    timer = setInterval(draw, 1000 / 24);
    return await end;
  } finally {
    clearInterval(timer);
    stream.getTracks().forEach((track) => track.stop());
  }
}
