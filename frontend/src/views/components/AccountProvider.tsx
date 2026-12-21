"use client";
import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { resolveHomeLocale } from "@/views/home-locale";
import { apiFetch } from "@/graphql/client";
import type { AccountRole, AppSession } from "@/graphql/types";
import {
  resolveInterfaceLocale,
  translate,
  type InterfaceLocale,
} from "@/i18n";
import { useExamMode } from "@/views/test/ExamModeProvider";
import { GUEST_GAME_LEVEL } from "@/views/games/shared/vocabulary/game-eligibility";
import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";
import { AuthDialog } from "./AuthDialog";
type Context = {
  ready: boolean;
  accountError: boolean;
  session: AppSession | null;
  authOpen: boolean;
  activeLevel: ProgressionLevel;
  locale: InterfaceLocale;
  t: (s: string) => string;
  openAuth: () => void;
  closeAuth: () => void;
  startGoogleAuth: () => void;
  login: (p: {
    usernameOrEmail: string;
    password?: string;
    role?: AccountRole;
  }) => Promise<void>;
  signup: (p: {
    name: string;
    username?: string;
    email: string;
    password?: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<AppSession | null>;
  setDeveloperLevel: (l: ProgressionLevel) => void;
};
type AccountState =
  | { status: "loading" | "error"; session: null }
  | { status: "ready"; session: AppSession | null };

async function readSession(signal: AbortSignal): Promise<AppSession | null> {
  const response = await apiFetch("/api/auth/session", { signal });
  const payload = await response.json();
  // A successful viewer: null is a guest. A failed check says nothing about
  // who is signed in and must not replace a known account with a guest.
  if (!response.ok || !Object.hasOwn(payload, "session"))
    throw new Error("Session check failed.");
  return payload.session;
}

const AccountContext = createContext<Context | null>(null);
export function AccountProvider({
  initialSession = null,
  children,
}: {
  initialSession?: AppSession | null;
  children: ReactNode;
}) {
  const [account, setAccount] = useState<AccountState>(
      initialSession
        ? { status: "ready", session: initialSession }
        : { status: "loading", session: null },
    ),
    [authOpen, setAuthOpen] = useState(false),
    [adminLevel, setAdminLevel] = useState<ProgressionLevel>("B2");
  const { session } = account;
  const ready = account.status === "ready";
  const accountError = account.status === "error";
  const router = useRouter();
  const isHome = usePathname() === "/";
  const { active: examActive } = useExamMode();
  const pending = useRef<{
    controller: AbortController;
    promise: Promise<AppSession | null>;
  } | null>(null);
  const commitSession = useCallback((session: AppSession | null) => {
    // A login, registration or logout supersedes any earlier viewer check.
    pending.current?.controller.abort();
    pending.current = null;
    setAccount({ status: "ready", session });
  }, []);
  const refreshSession = useCallback(() => {
    if (pending.current) return pending.current.promise;
    const controller = new AbortController();
    setAccount((previous) =>
      previous.status === "error"
        ? { status: "loading", session: null }
        : previous,
    );
    const promise = readSession(controller.signal)
      .then((session) => {
        if (!controller.signal.aborted)
          setAccount({ status: "ready", session });
        return session;
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setAccount((previous) =>
            previous.session ? previous : { status: "error", session: null },
          );
        return null;
      })
      .finally(() => {
        if (pending.current?.controller === controller) pending.current = null;
      });
    pending.current = { controller, promise };
    return promise;
  }, []);
  useEffect(() => {
    void refreshSession();
    const p = new URLSearchParams(location.search);
    if (p.has("openAuth") || p.has("authError")) setAuthOpen(true);
  }, [refreshSession]);
  useEffect(() => {
    if (!accountError) return;
    const retry = () => void refreshSession();
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [accountError, refreshSession]);
  const login = useCallback(
    async (p: Parameters<Context["login"]>[0]) => {
      const r = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(p),
      });
      const d = await r.json();
      if (!r.ok || !d.session) throw new Error(d.error || "Unable to sign in.");
      commitSession(d.session);
      setAuthOpen(false);
      if (!d.session.onboardingComplete) router.push("/onboarding");
    },
    [commitSession, router],
  );
  const signup = useCallback(
    async (p: Parameters<Context["signup"]>[0]) => {
      const r = await apiFetch("/api/auth/signup", {
        method: "POST",
        body: JSON.stringify(p),
      });
      const d = await r.json();
      if (!r.ok || !d.session)
        throw new Error(d.error || "Unable to create your account.");
      commitSession(d.session);
      setAuthOpen(false);
      router.push("/onboarding");
    },
    [commitSession, router],
  );
  const logout = useCallback(async () => {
    const response = await apiFetch("/api/auth/logout", { method: "POST" });
    if (!response.ok) throw new Error("Unable to sign out.");
    commitSession(null);
    router.push("/");
  }, [commitSession, router]);
  const activeLevel =
    session?.role === "admin"
      ? adminLevel
      : (session?.level ?? GUEST_GAME_LEVEL);
  const locale = isHome
    ? resolveHomeLocale(session)
    : resolveInterfaceLocale(session ? activeLevel : null);
  const t = useCallback((s: string) => translate(locale, s), [locale]);
  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);
  const value = useMemo(
    () => ({
      ready,
      accountError,
      session,
      authOpen,
      activeLevel,
      locale,
      t,
      openAuth: () => setAuthOpen(true),
      closeAuth: () => setAuthOpen(false),
      startGoogleAuth: () => {
        location.href =
          "/api/auth/google/start?returnTo=" +
          encodeURIComponent(location.pathname);
      },
      login,
      signup,
      logout,
      refreshSession,
      setDeveloperLevel: setAdminLevel,
    }),
    [
      ready,
      accountError,
      session,
      authOpen,
      activeLevel,
      locale,
      t,
      login,
      signup,
      logout,
      refreshSession,
    ],
  );
  return (
    <AccountContext.Provider value={value}>
      {children}
      {authOpen && !examActive && <AuthDialog localizeUnknownErrors={isHome} />}
    </AccountContext.Provider>
  );
}
export function useAccount() {
  const c = useContext(AccountContext);
  if (!c) throw new Error("AccountProvider is missing.");
  return c;
}
