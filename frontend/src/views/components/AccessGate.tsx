"use client";
import type { ReactNode } from "react";
import { useAccount } from "./AccountProvider";
export function AccountPending({ children }: { children?: ReactNode }) {
  const { accountError, refreshSession, t } = useAccount();
  if (accountError)
    return (
      <section className="workspace gate" role="alert">
        <p>{t("We couldn't check your account. Please try again.")}</p>
        <button className="button" onClick={() => void refreshSession()}>
          {t("Try again")}
        </button>
      </section>
    );
  return (
    children ?? (
      <p className="workspace" role="status">
        {t("Loading account…")}
      </p>
    )
  );
}

export function AccessGate({
  children,
  roles,
}: {
  children: ReactNode;
  roles?: string[];
}) {
  const { t, session, openAuth, ready } = useAccount();
  if (!ready) return <AccountPending />;
  if (!session)
    return (
      <section className="workspace gate">
        <h1>{t("Sign in to continue")}</h1>
        <p>{t("This section is available to account holders.")}</p>
        <button className="button" onClick={openAuth}>
          {t("Sign in")}
        </button>
      </section>
    );
  if (roles && !roles.includes(session.role))
    return (
      <section className="workspace gate">
        <h1>{t("Access unavailable")}</h1>
        <p>{t("This section is not assigned to your account.")}</p>
      </section>
    );
  return <>{children}</>;
}
