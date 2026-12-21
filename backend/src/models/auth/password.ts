import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
export function hashPassword(password: string) {
  if (password.length < 8 || password.length > 1024)
    throw new Error("Use a password between 8 and 1024 characters.");
  const salt = randomBytes(16).toString("hex");
  return `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}
export function verifyPassword(password: string, hash: string) {
  if (hash.startsWith("scrypt:")) {
    const [, salt, expected] = hash.split(":");
    const bytes = Buffer.from(expected ?? "", "hex");
    if (bytes.length !== 64) return false;
    return timingSafeEqual(scryptSync(password, salt, 64), bytes);
  }
  // Read-only compatibility for an explicitly imported V4 account; upgrade after successful sign-in.
  if (/^[a-f0-9]{64}$/.test(hash)) {
    return timingSafeEqual(
      Buffer.from(hash, "hex"),
      createHash("sha256").update(password).digest(),
    );
  }
  return false;
}
