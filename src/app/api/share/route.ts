import { createHmac, timingSafeEqual } from "node:crypto";
import { ImageResponse } from "next/og";
import { createElement as h } from "react";
type Card = { period: string; primary: string; films: number; serial: string };
function valid(c: Card) {
  return (
    c &&
    typeof c.period === "string" &&
    /^(\d{4}(?:-H1|-(?:0[1-9]|1[0-2]))?|All time)$/.test(c.period) &&
    typeof c.primary === "string" &&
    /^[A-Za-z ]{1,32}$/.test(c.primary) &&
    Number.isSafeInteger(c.films) &&
    c.films >= 0 &&
    c.films <= 10000000 &&
    typeof c.serial === "string" &&
    /^\d{6}$/.test(c.serial)
  );
}
function sign(encoded: string, secret: string) {
  return createHmac("sha256", secret).update(encoded).digest("base64url");
}
export async function POST(req: Request) {
  const secret = process.env.SHARE_SIGNING_KEY;
  if (!secret)
    return Response.json(
      { error: "Set SHARE_SIGNING_KEY to enable public previews." },
      { status: 503 },
    );
  try {
    const card: Card = await req.json();
    if (!valid(card)) throw Error();
    const { period, primary, films, serial } = card;
    const data = Buffer.from(
      JSON.stringify({ period, primary, films, serial }),
    ).toString("base64url");
    return Response.json(
      { card: data + "." + sign(data, secret) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "Invalid card" }, { status: 400 });
  }
}
export async function GET(req: Request) {
  const secret = process.env.SHARE_SIGNING_KEY;
  if (!secret) return new Response("Preview unavailable", { status: 503 });
  const url = new URL(req.url);
  try {
    const token = url.searchParams.get("card") || "";
    if (token.length > 600) throw Error();
    const [data, sig] = token.split(".");
    if (
      !sig ||
      !timingSafeEqual(Buffer.from(sign(data, secret)), Buffer.from(sig))
    )
      throw Error();
    const card: Card = JSON.parse(Buffer.from(data, "base64url").toString());
    if (!valid(card)) throw Error();
    if (url.searchParams.has("image"))
      return new ImageResponse(
        h(
          "div",
          {
            style: {
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              background: "#1c2933",
              color: "#fff3dc",
              padding: 70,
              width: "100%",
              height: "100%",
            },
          },
          h(
            "div",
            { style: { fontSize: 32, color: "#ff906b" } },
            "LETTERBOXD WRAPPED / " + card.period,
          ),
          h("div", { style: { fontSize: 88 } }, card.primary),
          h(
            "div",
            { style: { fontSize: 38 } },
            card.films + " screenings  ·  Card #" + card.serial,
          ),
        ),
        { width: 1200, height: 630 },
      );
    const endpoint = "/api/share?card=" + encodeURIComponent(token);
    const image = new URL(endpoint + "&image=1", url.origin).href.replace(
      /&/g,
      "&amp;",
    );
    const title = card.primary + " · Letterboxd Wrapped " + card.period;
    return new Response(
      '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' +
        title +
        '</title><meta property="og:title" content="' +
        title +
        '"><meta property="og:image" content="' +
        image +
        '"><meta name="twitter:card" content="summary_large_image"><body style="background:#1c2933;color:white;font:20px system-ui"><main><img style="width:min(100%,1000px)" src="' +
        image +
        '" alt="' +
        title +
        " with " +
        card.films +
        ' screenings"><p><a style="color:white" href="/?invite=card">Make your own Letterboxd Wrapped</a></p></main></html>',
      {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "public, max-age=3600",
        },
      },
    );
  } catch {
    return new Response("Invalid preview link", { status: 400 });
  }
}
