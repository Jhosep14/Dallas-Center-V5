import { createHash, randomBytes } from "node:crypto";
import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS } from "../../db/constants";
import { one, run } from "../../db/queries";
import { cookies, requireContext } from "../../middleware/request-context";
import { GAME_IDS } from "../games/shared/catalog";
import type { AccountRole, AppSession, LearningLevel } from "../users.types";
export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}
export async function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export function limaDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function limaDayUtcRange(date = new Date()) {
  const start = new Date(`${limaDay(date)}T05:00:00.000Z`);
  return {
    start: start.toISOString(),
    end: new Date(start.getTime() + 86400000).toISOString(),
  };
}
export async function getAppSession(): Promise<AppSession | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const context = requireContext();
  if (context.accountRead?.token !== token)
    context.accountRead = { token, result: readAccount(token) };
  return context.accountRead.result;
}

// Snapshot all viewer fields in one D1 request. Independent aggregates keep
// multiple book grants or assignments from multiplying a learner's points.
async function readAccount(token: string): Promise<AppSession | null> {
  const now = new Date();
  const day = limaDayUtcRange(now);
  const user = await one<{
    id: string;
    first_name: string | null;
    last_name: string | null;
    username: string | null;
    email: string;
    role: AccountRole;
    english_level: LearningLevel;
    google_subject: string;
    profile_complete: number;
    is_minor: number;
    class_id: string | null;
    game_levels: string;
    book_ids: string;
    today: number;
    total: number;
    used: number;
  }>(
    `SELECT u.id, u.first_name, u.last_name, u.username, u.email, u.role,
            u.english_level, u.google_subject, u.profile_complete, u.is_minor, e.class_id,
       (SELECT json_group_object(a.game_code, a.playable_level)
          FROM game_assignments a WHERE a.user_id=u.id AND a.status='active') AS game_levels,
       CASE u.role
         WHEN 'admin' THEN (SELECT json_group_array(b.id) FROM books b)
         WHEN 'teacher' THEN (SELECT json_group_array(DISTINCT c.book_id)
                               FROM classes c WHERE c.teacher_id=u.id)
         ELSE (SELECT json_group_array(c.book_id) FROM classes c WHERE c.id=e.class_id)
       END AS book_ids,
       (SELECT COUNT(*) FROM game_results r WHERE r.user_id=u.id AND r.passed=1
          AND r.attempted_at>=? AND r.attempted_at<?) AS today,
       (SELECT COUNT(*) FROM game_results r WHERE r.user_id=u.id AND r.passed=1) AS total,
       (SELECT COUNT(*) FROM usage_events v WHERE v.subject_type='user'
          AND v.subject_id=u.id AND v.lima_day=?) AS used
     FROM sessions s JOIN users u ON u.id=s.user_id
     LEFT JOIN enrollments e ON e.user_id=u.id
     WHERE s.token_hash=? AND s.expires_at>? AND u.account_status='active'`,
    day.start,
    day.end,
    limaDay(now),
    await sha256(token),
    now.toISOString(),
  );
  if (!user) return null;
  const bookIds: string[] = JSON.parse(user.book_ids);
  return {
    id: user.id,
    displayName:
      [user.first_name, user.last_name].filter(Boolean).join(" ") ||
      user.username ||
      user.email.split("@")[0],
    firstName: user.first_name || "",
    email: user.email,
    role: user.role,
    level: user.english_level,
    dailyPoints: user.today * 20,
    totalPoints: user.total * 20,
    avatarUrl: null,
    provider: user.google_subject?.startsWith("local:")
      ? "credentials"
      : "google",
    // Administrators can use the site without completing a learner profile.
    onboardingComplete: user.role === "admin" || Boolean(user.profile_complete),
    isMinor: Boolean(user.is_minor),
    hasClassAccess: bookIds.length > 0,
    classId: user.class_id || null,
    sessionsUsedToday: user.used,
    sessionsRemaining: null,
    assignedGameLevels: JSON.parse(user.game_levels),
    accessibleGameIds: [...GAME_IDS],
    accessibleBookIds: bookIds,
  };
}
export async function requireDeveloper() {
  const s = await getAppSession();
  return s?.role === "admin" ? s : null;
}
export async function requireAccount(...roles: AccountRole[]) {
  const s = await getAppSession();
  if (!s)
    throw Object.assign(new Error("Sign in to continue."), { status: 401 });
  if (roles.length && !roles.includes(s.role))
    throw Object.assign(new Error("Your account cannot perform this action."), {
      status: 403,
    });
  return s;
}
export async function createSession(userId: string) {
  const token = randomBytes(32).toString("hex");
  const now = new Date();
  await run(
    "INSERT INTO sessions(token_hash,user_id,created_at,expires_at,last_seen_at) VALUES(?,?,?,?,?)",
    await sha256(token),
    userId,
    now.toISOString(),
    new Date(now.getTime() + SESSION_MAX_AGE_SECONDS * 1000).toISOString(),
    now.toISOString(),
  );
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: SESSION_MAX_AGE_SECONDS,
    path: "/",
  });
}
export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token)
    await run("DELETE FROM sessions WHERE token_hash=?", await sha256(token));
  jar.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
}
