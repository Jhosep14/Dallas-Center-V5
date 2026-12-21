import { randomUUID } from "node:crypto";
import { run } from "../db/queries";
import { text } from "./users.model";
export async function contact(p: any) {
  const name = text(p.name, "name", 120),
    email = text(p.email, "email", 254),
    topic = text(p.topic || "General question", "topic", 120),
    message = text(p.message, "message", 4000);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Enter a valid email.");
  await run(
    "INSERT INTO contact_messages VALUES(?,?,?,?,?,?,?)",
    randomUUID(),
    name,
    email,
    topic,
    message,
    "local_saved",
    new Date().toISOString(),
  );
  return {
    saved: true,
    delivery: "local_saved",
    message:
      "Your message was saved in the local version. Email delivery will be connected before deployment.",
  };
}
