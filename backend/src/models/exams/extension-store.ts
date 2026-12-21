const availability = new Map<string, { available: boolean; until: number }>();

export async function publishedChromeStoreLink(
  value: unknown,
): Promise<string | null> {
  if (typeof value !== "string") return null;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return null;
  }
  const match = url.pathname.match(/^\/detail\/(?:[^/]+\/)?([a-p]{32})\/?$/);
  if (
    url.protocol !== "https:" ||
    url.hostname !== "chromewebstore.google.com" ||
    url.port ||
    url.username ||
    url.password ||
    !match
  )
    return null;
  const id = match[1];
  const cached = availability.get(id);
  if (cached && cached.until > Date.now())
    return cached.available ? `${url.origin}${url.pathname}` : null;

  // Google's public update manifest advertises a package only after it is released.
  // Read metadata only; never download or execute the extension package here.
  const endpoint = new URL("https://clients2.google.com/service/update2/crx");
  endpoint.searchParams.set("response", "updatecheck");
  endpoint.searchParams.set("prodversion", "144.0.0.0");
  endpoint.searchParams.set("acceptformat", "crx3");
  endpoint.searchParams.set("x", `id=${id}&uc`);
  let available = false;
  try {
    const response = await fetch(endpoint, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      signal: AbortSignal.timeout(3000),
    });
    if (response.ok) {
      const xml = await response.text();
      const app =
        xml.length <= 64000
          ? xml.match(
              new RegExp(
                `<app\\b(?=[^>]*\\bappid=["']${id}["'])[^>]*>([\\s\\S]*?)<\\/app>`,
                "i",
              ),
            )
          : null;
      const update = app?.[1].match(/<updatecheck\b[^>]*>/i)?.[0] ?? "";
      available =
        /\bstatus=["']ok["']/i.test(update) &&
        /\bversion=["']\d+(?:\.\d+){1,3}["']/i.test(update) &&
        /\bcodebase=["']https:\/\//i.test(update);
    }
  } catch {
    /* Exams remain available if the store cannot be reached. */
  }
  availability.set(id, {
    available,
    until: Date.now() + (available ? 600000 : 60000),
  });
  return available ? `${url.origin}${url.pathname}` : null;
}
