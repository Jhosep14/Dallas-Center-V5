import type { AppSession } from "@/graphql/types";
import type { InterfaceLocale } from "@/i18n";

export function resolveHomeLocale(
  session: Pick<AppSession, "role" | "level"> | null,
): InterfaceLocale {
  return session?.role === "student" &&
    /^(?:B[12]|C[12])\+?$/.test(session.level)
    ? "en"
    : "es";
}
