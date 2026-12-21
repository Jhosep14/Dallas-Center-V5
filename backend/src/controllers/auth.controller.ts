import { destroySession, getAppSession } from "../models/auth/session";
import * as Users from "../models/users.model";

export async function session() {
  return Response.json(
    { session: await getAppSession() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function login(r: Request) {
  return Response.json({ session: await Users.login(await r.json()) });
}
export async function signup(r: Request) {
  return Response.json({ session: await Users.register(await r.json()) });
}
export async function logout() {
  await destroySession();
  return Response.json({ ok: true });
}
export async function capabilities() {
  return Response.json({
    googleConfigured: Boolean(
      process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
    ),
    local: true,
  });
}
