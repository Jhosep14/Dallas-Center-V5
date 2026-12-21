import { runtimeSecret } from "../../db/client";

export const OAUTH_STATE_COOKIE = "dallas-google-state";
export const OAUTH_VERIFIER_COOKIE = "dallas-google-verifier";
export const OAUTH_NONCE_COOKIE = "dallas-google-nonce";
export const OAUTH_RETURN_COOKIE = "dallas-google-return";

type GoogleClaims = {
  sub: string;
  email: string;
  email_verified: boolean;
  given_name?: string;
  family_name?: string;
  picture?: string;
  iss: string;
  aud: string;
  exp: number;
  nonce?: string;
};

function base64Url(bytes: Uint8Array) {
  let binary = "";
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte);
  });
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

function decodeBase64Url(value: string) {
  const normalized = value
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(normalized);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

export function randomOAuthValue(size = 32) {
  const bytes = new Uint8Array(size);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}
export async function pkceChallenge(verifier: string) {
  return base64Url(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    ),
  );
}
export function canonicalOrigin(request: Request) {
  return (
    process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") ||
    new URL(request.url).origin
  );
}
export function safeReturnPath(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//")
    ? value.slice(0, 500)
    : "/games";
}

async function verifyGoogleIdToken(
  idToken: string,
  expectedNonce: string,
): Promise<GoogleClaims> {
  const parts = idToken.split(".");
  if (parts.length !== 3)
    throw new Error("Google returned an invalid identity token.");
  const header = JSON.parse(
    new TextDecoder().decode(decodeBase64Url(parts[0])),
  ) as { alg?: string; kid?: string };
  const claims = JSON.parse(
    new TextDecoder().decode(decodeBase64Url(parts[1])),
  ) as GoogleClaims;
  const clientId = await runtimeSecret("GOOGLE_CLIENT_ID");
  if (header.alg !== "RS256" || !header.kid)
    throw new Error("Google returned an unsupported identity token.");
  if (
    !["accounts.google.com", "https://accounts.google.com"].includes(
      claims.iss,
    ) ||
    claims.aud !== clientId ||
    claims.exp * 1000 <= Date.now()
  )
    throw new Error(
      "The Google identity token is not valid for this application.",
    );
  if (!claims.email_verified || !claims.email || claims.nonce !== expectedNonce)
    throw new Error("Google could not verify this email session.");
  const response = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    headers: { Accept: "application/json" },
  });
  if (!response.ok)
    throw new Error("Google signing keys are temporarily unavailable.");
  const keys = (await response.json()) as {
    keys?: (JsonWebKey & { kid?: string })[];
  };
  const key = keys.keys?.find((candidate) => candidate.kid === header.kid);
  if (!key) throw new Error("Google returned an unknown signing key.");
  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    key,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const verified = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    decodeBase64Url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!verified) throw new Error("Google identity verification failed.");
  return claims;
}

export async function exchangeGoogleCode(
  code: string,
  verifier: string,
  nonce: string,
  redirectUri: string,
) {
  const clientId = await runtimeSecret("GOOGLE_CLIENT_ID");
  const clientSecret = await runtimeSecret("GOOGLE_CLIENT_SECRET");
  if (!clientId || !clientSecret)
    throw new Error(
      "Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.",
    );
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  const payload = (await response.json()) as {
    id_token?: string;
    error_description?: string;
  };
  if (!response.ok || !payload.id_token)
    throw new Error(
      payload.error_description || "Google sign-in could not be completed.",
    );
  return verifyGoogleIdToken(payload.id_token, nonce);
}
