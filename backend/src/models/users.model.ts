import { randomUUID } from "node:crypto";
import { isLearningLevel } from "../db/constants";
import { batch, one, rows, run } from "../db/queries";
import { hashPassword, verifyPassword } from "./auth/password";
import {
  createSession,
  getAppSession,
  normalizeEmail,
  requireAccount,
} from "./auth/session";
import type { OnboardingProfile } from "./users.types";
export function text(
  value: unknown,
  label: string,
  max = 200,
  optional = false,
) {
  if (
    typeof value !== "string" ||
    (!optional && !value.trim()) ||
    value.trim().length > max ||
    value.includes("\0")
  )
    throw new Error(`Enter a valid ${label}.`);
  return value.trim();
}
function passwordValue(value: unknown) {
  if (typeof value !== "string" || value.length < 8 || value.length > 1024)
    throw new Error("Use a password between 8 and 1024 characters.");
  return value;
}
export async function register(input: any, admin = false) {
  if (admin) await requireAccount("admin");
  const name = text(
    input.name || `${input.firstName || ""} ${input.lastName || ""}`,
    "name",
    160,
  );
  const email = normalizeEmail(text(input.email, "email", 254));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Enter a valid email address.");
  const username = text(input.username || email.split("@")[0], "username", 24);
  if (!/^[a-zA-Z0-9._ -]{3,24}$/.test(username))
    throw new Error(
      "Username must have 3–24 letters, numbers, spaces, dots, hyphens or underscores.",
    );
  if (
    await one(
      "SELECT id FROM users WHERE lower(email)=? OR username_normalized=?",
      email,
      username.toLowerCase(),
    )
  )
    throw new Error("An account with this email or username already exists.");
  const role =
    admin && ["visitor", "student", "teacher", "admin"].includes(input.role)
      ? input.role
      : "visitor";
  const id = randomUUID(),
    now = new Date().toISOString(),
    parts = name.split(/\s+/);
  if (
    role === "student" &&
    !(await one("SELECT id FROM classes WHERE id=?", input.classId))
  )
    throw new Error("Select a class for a student account.");
  await run(
    "INSERT INTO users(id,google_subject,email,role,first_name,last_name,username,username_normalized,password_hash,english_level,created_at,updated_at,last_login_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
    id,
    `local:${id}`,
    email,
    role,
    parts[0],
    parts.slice(1).join(" "),
    username,
    username.toLowerCase(),
    hashPassword(passwordValue(input.password)),
    "A1",
    now,
    now,
    now,
  );
  if (role === "student")
    await run(
      "INSERT INTO enrollments(user_id,class_id,enrolled_at) VALUES(?,?,?)",
      id,
      input.classId,
      now,
    );
  if (!admin) await createSession(id);
  return admin ? { id } : getAppSession();
}
export async function login(input: any) {
  const identifier = text(
    input.usernameOrEmail || input.email,
    "email or username",
    254,
  ).toLowerCase();
  const password = passwordValue(input.password);
  const user = await one<any>(
    "SELECT * FROM users WHERE lower(email)=? OR username_normalized=?",
    identifier,
    identifier,
  );
  if (
    !user ||
    !user.password_hash ||
    !verifyPassword(password, user.password_hash)
  )
    throw Object.assign(new Error("Incorrect email/username or password."), {
      status: 401,
    });
  if (user.account_status !== "active")
    throw Object.assign(new Error("This account is suspended."), {
      status: 403,
    });
  if (!user.password_hash.startsWith("scrypt:"))
    await run(
      "UPDATE users SET password_hash=? WHERE id=?",
      hashPassword(password),
      user.id,
    );
  await createSession(user.id);
  return getAppSession();
}
export async function readProfile() {
  const s = await requireAccount();
  const u = await one<any>("SELECT * FROM users WHERE id=?", s.id);
  return {
    firstName: u.first_name || "",
    lastName: u.last_name || "",
    username: u.username || "",
    dateOfBirth: u.date_of_birth || "",
    email: u.email,
    studyDuration: u.study_duration || "",
    learnedWhere: u.learned_where || "",
    englishLevel: u.english_level,
    skills: JSON.parse(u.skills_json || "[]"),
    promotionalEmails: Boolean(u.promotional_emails),
    acceptedTerms: Boolean(u.terms_accepted_at),
  } satisfies OnboardingProfile;
}
export async function saveProfile(input: any, onboarding = false) {
  const s = await requireAccount();
  const first = text(input.firstName, "first name", 80),
    last = text(input.lastName, "last name", 80);
  const current = await one<any>("SELECT * FROM users WHERE id=?", s.id);
  const email = input.email
    ? normalizeEmail(text(input.email, "email", 254))
    : current.email;
  if (
    email !== current.email &&
    (!current.password_hash ||
      !verifyPassword(input.currentPassword || "", current.password_hash))
  )
    throw new Error("Your current password is required to change your email.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Enter a valid email address.");
  const level = input.englishLevel ?? current.english_level;
  if (!isLearningLevel(level)) throw new Error("Select a valid English level.");
  const username = text(
    input.username ?? current.username ?? first,
    "username",
    24,
  );
  const dob = input.dateOfBirth ?? current.date_of_birth;
  if (dob && (!/^\d{4}-\d{2}-\d{2}$/.test(dob) || new Date(dob) > new Date()))
    throw new Error("Enter a valid date of birth.");
  if (
    onboarding &&
    (!dob ||
      !input.studyDuration ||
      !input.learnedWhere ||
      !input.skills?.length ||
      !input.acceptedTerms)
  )
    throw new Error("Complete your learning profile and accept the terms.");
  const now = new Date().toISOString();
  await run(
    "UPDATE users SET first_name=?,last_name=?,username=?,username_normalized=?,email=?,date_of_birth=?,english_level=?,study_duration=?,learned_where=?,skills_json=?,promotional_emails=?,terms_accepted_at=?,profile_complete=?,updated_at=? WHERE id=?",
    first,
    last,
    username,
    username.toLowerCase(),
    email,
    dob || null,
    level,
    input.studyDuration ?? current.study_duration,
    input.learnedWhere ?? current.learned_where,
    JSON.stringify(input.skills ?? JSON.parse(current.skills_json || "[]")),
    input.promotionalEmails ? 1 : 0,
    current.terms_accepted_at || (input.acceptedTerms ? now : null),
    onboarding ? 1 : current.profile_complete,
    now,
    s.id,
  );
  return readProfile();
}
export async function changePassword(input: any) {
  const s = await requireAccount();
  const u = await one<any>("SELECT password_hash FROM users WHERE id=?", s.id);
  if (
    !u?.password_hash ||
    !verifyPassword(input.currentPassword || "", u.password_hash)
  )
    throw new Error("Your current password is incorrect.");
  if (input.password !== input.confirmPassword)
    throw new Error("The new passwords do not match.");
  await run(
    "UPDATE users SET password_hash=?,updated_at=? WHERE id=?",
    hashPassword(passwordValue(input.password)),
    new Date().toISOString(),
    s.id,
  );
  return { saved: true };
}
export async function listUsers() {
  const s = await requireAccount("admin", "teacher");
  return rows<any>(
    `SELECT DISTINCT u.id,u.first_name,u.last_name,u.email,u.username,u.role,u.account_status,u.english_level,u.date_of_birth,e.class_id FROM users u LEFT JOIN enrollments e ON e.user_id=u.id LEFT JOIN classes c ON c.id=e.class_id WHERE ?='admin' OR c.teacher_id=? ORDER BY u.last_name,u.first_name`,
    s.role,
    s.id,
  );
}
export async function updateAccount(input: any) {
  await requireAccount("admin");
  const u = await one<any>("SELECT * FROM users WHERE id=?", input.id);
  if (!u) throw new Error("Account not found.");
  const role = input.role ?? u.role;
  if (
    role === "student" &&
    !(await one("SELECT user_id FROM enrollments WHERE user_id=?", u.id))
  )
    throw new Error("Use enrollment to assign this learner to a class first.");
  if (!["visitor", "student", "teacher", "admin"].includes(role))
    throw new Error("Invalid role.");
  if (
    u.role === "admin" &&
    role !== "admin" &&
    Number(
      (
        await one<any>(
          "SELECT COUNT(*) AS n FROM users WHERE role='admin' AND account_status='active'",
        )
      )?.n,
    ) <= 1
  )
    throw new Error("The final administrator cannot be removed.");
  if (
    u.role === "teacher" &&
    role !== "teacher" &&
    (await one("SELECT id FROM classes WHERE teacher_id=?", u.id))
  )
    throw new Error(
      "Reassign this teacher’s classes before changing their role.",
    );
  if (
    input.accountStatus === "suspended" &&
    u.role === "admin" &&
    Number(
      (
        await one<any>(
          "SELECT COUNT(*) AS n FROM users WHERE role='admin' AND account_status='active'",
        )
      )?.n,
    ) <= 1
  )
    throw new Error("The final administrator cannot be suspended.");
  if (
    input.accountStatus &&
    !["active", "suspended"].includes(input.accountStatus)
  )
    throw new Error("Invalid account status.");
  const email =
    input.email === undefined
      ? u.email
      : normalizeEmail(text(input.email, "email", 254));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Enter a valid email address.");
  const dob =
    input.dateOfBirth === undefined
      ? u.date_of_birth
      : input.dateOfBirth || null;
  if (
    dob &&
    (!/^\d{4}-\d{2}-\d{2}$/.test(dob) ||
      Number.isNaN(Date.parse(dob)) ||
      new Date(dob).toISOString().slice(0, 10) !== dob ||
      new Date(dob) > new Date())
  )
    throw new Error("Enter a valid date of birth.");
  await batch([
    ...(role !== "student" && u.role === "student"
      ? [
          ["DELETE FROM enrollments WHERE user_id=?", u.id] as [
            string,
            ...unknown[],
          ],
        ]
      : []),
    [
      "UPDATE users SET first_name=?,last_name=?,email=?,date_of_birth=?,role=?,account_status=?,english_level=?,updated_at=? WHERE id=?",
      input.firstName ?? u.first_name,
      input.lastName ?? u.last_name,
      email,
      dob,
      role,
      input.accountStatus ?? u.account_status,
      isLearningLevel(input.level) ? input.level : u.english_level,
      new Date().toISOString(),
      u.id,
    ],
  ]);
  return { saved: true };
}
