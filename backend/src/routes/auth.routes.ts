import { Router } from "express";
import { randomUUID } from "node:crypto";
import { SITE_ORIGIN } from "../config/environment";
import { one, run } from "../db/queries";
import { cookies } from "../middleware/request-context";
import {
  exchangeGoogleCode,
  pkceChallenge,
  randomOAuthValue,
  safeReturnPath,
} from "../models/auth/google";
import { createSession } from "../models/auth/session";
export const authRoutes = Router();
authRoutes.get("/google/start", async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    res.redirect(
      `${SITE_ORIGIN}/?authError=${encodeURIComponent("Google sign-in is not configured in this local version yet.")}`,
    );
    return;
  }
  const state = randomOAuthValue(),
    nonce = randomOAuthValue(),
    verifier = randomOAuthValue(48),
    jar = await cookies();
  for (const [key, value] of Object.entries({
    state,
    nonce,
    verifier,
    returnTo: safeReturnPath(
      typeof req.query.returnTo === "string" ? req.query.returnTo : null,
    ),
  }))
    jar.set(`v5-google-${key}`, value, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: `${SITE_ORIGIN}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: await pkceChallenge(verifier),
    code_challenge_method: "S256",
  }).toString();
  res.redirect(url.href);
});
authRoutes.get("/google/callback", async (req, res) => {
  try {
    const jar = await cookies(),
      state = jar.get("v5-google-state")?.value,
      nonce = jar.get("v5-google-nonce")?.value,
      verifier = jar.get("v5-google-verifier")?.value,
      returnTo = jar.get("v5-google-returnTo")?.value;
    if (
      !state ||
      req.query.state !== state ||
      !nonce ||
      !verifier ||
      typeof req.query.code !== "string"
    )
      throw new Error("Google sign-in expired. Please try again.");
    for (const key of ["state", "nonce", "verifier", "returnTo"])
      jar.set(`v5-google-${key}`, "", { maxAge: 0, path: "/" });
    const claims = await exchangeGoogleCode(
      req.query.code,
      verifier,
      nonce,
      `${SITE_ORIGIN}/api/auth/google/callback`,
    );
    let user = await one<any>(
      "SELECT * FROM users WHERE google_subject=?",
      claims.sub,
    );
    if (!user) {
      const existing = await one<any>(
        "SELECT id FROM users WHERE lower(email)=lower(?)",
        claims.email,
      );
      if (existing)
        throw new Error(
          "This email already has an account. Sign in with your password before linking another provider.",
        );
      const id = randomUUID(),
        now = new Date().toISOString();
      await run(
        "INSERT INTO users(id,google_subject,email,role,first_name,last_name,created_at,updated_at,last_login_at) VALUES(?,?,?,'visitor',?,?,?,?,?)",
        id,
        claims.sub,
        claims.email,
        claims.given_name || "",
        claims.family_name || "",
        now,
        now,
        now,
      );
      user = { id, profile_complete: 0 };
    }
    await createSession(user.id);
    res.redirect(
      SITE_ORIGIN +
        (user.profile_complete
          ? safeReturnPath(returnTo || null)
          : "/onboarding"),
    );
  } catch (error: any) {
    res.redirect(
      `${SITE_ORIGIN}/?authError=${encodeURIComponent(error.message)}`,
    );
  }
});
