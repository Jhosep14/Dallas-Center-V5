const accountFields =
  "id displayName firstName email role level onboardingComplete classId accessibleBookIds accessibleGameIds assignedGameLevels hasClassAccess dailyPoints totalPoints sessionsUsedToday sessionsRemaining provider isMinor";
const courseFields =
  "id name code level teacher teacher_id:teacherId book_id:bookId book_title:bookTitle group_letter:groupLetter period_id:periodId period start_date:startDate end_date:endDate monthly_price:monthlyPrice schedule{id class_id:classId weekday start_time:startTime end_time:endTime}";

export async function requestGraphQL(
  query: string,
  variables: unknown,
  init: RequestInit,
) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  let signal = init.signal;
  // Bound page reads, including response parsing. Never replay a mutation.
  if (query.startsWith("query")) {
    const timeout = AbortSignal.timeout(12_000);
    signal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  }
  try {
    const response = await fetch("/graphql", {
      method: "POST",
      credentials: "same-origin",
      headers,
      signal,
      cache: "no-store",
      body: JSON.stringify({ query, variables }),
    });
    const result = await response.json();
    if (result?.errors?.length || (response.ok && result?.data)) return result;
  } catch (error) {
    if (init.signal?.aborted) throw error;
  }
  throw new Error("Could not reach the server. Please try again.");
}
/** Typed operations for account, courses and books; polymorphic game/exam envelopes use the migration registry. */
export async function coreFetch(
  path: string,
  method: string,
  body: unknown,
  query: Record<string, string>,
  signal?: AbortSignal | null,
): Promise<Response | null> {
  let document = "",
    variables: unknown = {},
    field = "",
    key = "";
  if (path === "/api/auth/session" && method === "GET") {
    document = `query {viewer{${accountFields}}}`;
    field = "viewer";
    key = "session";
  }
  if (path === "/api/auth/login" && method === "POST") {
    document = `mutation($input:LoginInput!){signIn(input:$input){${accountFields}}}`;
    variables = { input: body };
    field = "signIn";
    key = "session";
  }
  if (path === "/api/auth/signup" && method === "POST") {
    document = `mutation($input:RegistrationInput!){register(input:$input){${accountFields}}}`;
    variables = { input: body };
    field = "register";
    key = "session";
  }
  if (path === "/api/auth/logout" && method === "POST") {
    document = "mutation{signOut{ok}}";
    field = "signOut";
  }
  if (path === "/api/courses" && method === "GET") {
    document = `query($filter:CourseFilter){courseCatalog(filter:$filter){${courseFields}}}`;
    variables = { filter: query };
    field = "courseCatalog";
    key = "courses";
  }
  if (path === "/api/books" && method === "GET") {
    document = "query{bookCatalog{id title series seriesLabel type level}}";
    field = "bookCatalog";
    key = "books";
  }
  if (!document) return null;
  const result = await requestGraphQL(document, variables, { signal });
  if (result.errors?.length)
    return Response.json(
      { error: result.errors[0].message },
      { status: result.errors[0].extensions?.status || 400 },
    );
  if (!Object.hasOwn(result.data, field))
    throw new Error("The backend returned no data.");
  const value = result.data[field];
  return Response.json(key ? { [key]: value } : value);
}
