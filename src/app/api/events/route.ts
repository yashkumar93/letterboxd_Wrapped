const events = new Set([
  "import",
  "reveal",
  "complete",
  "export",
  "invitation",
  "referred-reveal",
]);
export async function POST(request: Request) {
  if (process.env.ENABLE_FUNNEL !== "true")
    return new Response(null, { status: 204 });
  try {
    const body = await request.json();
    if (!events.has(body?.event) || Object.keys(body).length !== 1)
      return new Response(null, { status: 400 });
    console.info(JSON.stringify({ type: "credits-funnel", event: body.event }));
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
