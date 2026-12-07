const maxBytes = 512 * 1024;

export async function GET(request: Request) {
  const username = new URL(request.url).searchParams.get("username") ?? "";
  if (!/^[A-Za-z0-9_]{1,32}$/.test(username)) {
    return Response.json(
      { error: "Enter a valid Letterboxd username." },
      { status: 400 },
    );
  }
  try {
    const source = await fetch(
      "https://letterboxd.com/" + username.toLowerCase() + "/rss/",
      {
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(7500),
        headers: { Accept: "application/rss+xml" },
      },
    );
    if (!source.ok || !source.body) {
      return Response.json(
        { error: "No public RSS feed was available for this username." },
        { status: 404 },
      );
    }
    const reader = source.body.getReader();
    const decoder = new TextDecoder();
    let size = 0;
    let feed = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return Response.json(
          { error: "This RSS feed is too large to preview." },
          { status: 413 },
        );
      }
      feed += decoder.decode(value, { stream: true });
    }
    return Response.json(
      { feed: feed + decoder.decode() },
      {
        headers: {
          "Cache-Control": "no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch {
    return Response.json(
      {
        error:
          "The Letterboxd RSS feed did not respond. Try again or open your export.",
      },
      { status: 502 },
    );
  }
}
