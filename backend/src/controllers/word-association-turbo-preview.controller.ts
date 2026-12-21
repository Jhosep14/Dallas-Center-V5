const endpoint = "http://127.0.0.1:8768";
const maxAudioBytes = 16_000 * 4 * 5;

function isLocalPreview(request: Request) {
  const url = new URL(request.url);
  return (
    process.env.NODE_ENV === "development" &&
    (url.hostname === "localhost" || url.hostname === "127.0.0.1") &&
    request.headers.get("sec-fetch-site") !== "cross-site"
  );
}

async function forward(path: string, init?: RequestInit) {
  try {
    const response = await fetch(endpoint + path, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) return Response.json(await response.json());
  } catch {
    // A stopped or busy local model should surface as an unavailable preview.
  }
  return Response.json(
    { error: "The local Whisper Turbo preview is unavailable." },
    { status: 503 },
  );
}

export function GET(request: Request) {
  if (!isLocalPreview(request)) return new Response(null, { status: 404 });
  return forward("/ready");
}

export async function POST(request: Request) {
  if (!isLocalPreview(request)) return new Response(null, { status: 404 });
  if (request.headers.get("content-type") !== "application/octet-stream")
    return new Response(null, { status: 415 });
  const bytes = Number(request.headers.get("content-length"));
  if (
    !Number.isInteger(bytes) ||
    bytes < 4 ||
    bytes > maxAudioBytes ||
    bytes % 4 !== 0
  ) {
    return new Response(null, { status: 400 });
  }
  const audio = await request.arrayBuffer();
  if (audio.byteLength !== bytes) return new Response(null, { status: 400 });
  return forward("/transcribe", {
    method: "POST",
    body: audio,
    headers: { "Content-Type": "application/octet-stream" },
  });
}
