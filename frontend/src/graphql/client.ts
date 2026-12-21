import { coreFetch, requestGraphQL } from "./core-client";
import { operations } from "./operations";
function match(pattern: string, path: string) {
  const names: string[] = [];
  const escaped = pattern.replace(/\[([^\]]+)\]/g, (_, key) => {
    names.push(key);
    return "([^/]+)";
  });
  const m = path.match(new RegExp("^" + escaped + "/?$"));
  return m
    ? Object.fromEntries(
        names.map((name, i) => [name, decodeURIComponent(m[i + 1])]),
      )
    : null;
}
/** Named GraphQL operations preserve the migrated game/exam payloads during transport extraction. */
export async function apiFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
): Promise<Response> {
  const raw =
    typeof input === "string"
      ? input
      : input instanceof URL
        ? input.toString()
        : input.url;
  if (!raw.startsWith("/api/")) return fetch(input, init);
  const url = new URL(raw, "http://local"),
    method = (init.method || "GET").toUpperCase();
  if (
    url.pathname.includes("/assets/") ||
    url.pathname.startsWith("/api/books/")
  )
    return fetch(input, init);
  let found: (typeof operations)[number] | undefined,
    params: Record<string, string> | null = null;
  for (const op of operations) {
    if (op.method !== method) continue;
    const m = match(op.path, url.pathname);
    if (m) {
      found = op;
      params = m;
      break;
    }
  }
  if (!found)
    throw new Error(
      `No GraphQL operation registered for ${method} ${url.pathname}.`,
    );
  let body: unknown = {};
  if (typeof init.body === "string")
    try {
      body = JSON.parse(init.body);
    } catch {
      throw new Error("JSON request body is required.");
    }
  const typed = await coreFetch(
    url.pathname,
    method,
    body,
    Object.fromEntries(url.searchParams),
    init.signal,
  );
  if (typed) return typed;
  const operation = method === "GET" ? "query" : "mutation";
  const envelope = await requestGraphQL(
    `${operation} ${found.field}($input:OperationInput){${found.field}(input:$input){status body}}`,
    { input: { params, query: Object.fromEntries(url.searchParams), body } },
    init,
  );
  if (envelope.errors?.length) throw new Error(envelope.errors[0].message);
  const result = envelope.data?.[found.field];
  if (!result) throw new Error("The backend returned no data.");
  return new Response(JSON.stringify(result.body), {
    status: result.status,
    headers: {
      ...Object.fromEntries(new Headers(init.headers)),
      "Content-Type": "application/json",
    },
  });
}
