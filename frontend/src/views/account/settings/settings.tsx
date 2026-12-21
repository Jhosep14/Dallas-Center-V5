"use client";
import { PageShell } from "@/views/modules/PageShell";
import { useState } from "react";
import { action, useResource } from "@/graphql/useResource";
import { AccessGate } from "@/views/components/AccessGate";
import { useAccount } from "@/views/components/AccountProvider";
import { LoadError } from "@/views/components/LoadError";
export function Settings() {
  const { t } = useAccount();
  return (
    <AccessGate>
      <SettingsForm />
    </AccessGate>
  );
}
function SettingsForm() {
  const { t } = useAccount();
  const { data, loading, error, refresh } = useResource<any>("/api/profile", {
    profile: null,
  });
  const { refreshSession } = useAccount();
  const [message, setMessage] = useState(""),
    [failure, setFailure] = useState("");
  async function save(e: React.FormEvent<HTMLFormElement>, password = false) {
    e.preventDefault();
    setFailure("");
    setMessage("");
    const form = e.currentTarget;
    try {
      await action(
        password ? "/api/settings/password" : "/api/profile",
        Object.fromEntries(new FormData(form)),
        password ? "POST" : "PUT",
      );
      setMessage(password ? t("Password updated.") : t("Profile saved."));
      if (password) form.reset();
      await refresh();
      await refreshSession();
    } catch (e: any) {
      setFailure(e.message);
    }
  }
  return (
    <main className="workspace narrow">
      <header className="page-heading">
        <h1>{t("Account settings.")}</h1>
        <p>{t("Your personal details and password.")}</p>
      </header>
      {error && <LoadError message={error} retry={refresh} />}
      {failure && (
        <p className="feedback error" role="alert">
          {failure}
        </p>
      )}
      {message && (
        <p className="feedback" role="status">
          {message}
        </p>
      )}
      {loading && !data.profile ? (
        <p>{t("Loading your profile\u2026")}</p>
      ) : (
        data.profile && (
          <>
            <section className="surface">
              <h2>{t("Profile details")}</h2>
              <form className="form-grid" onSubmit={(e) => void save(e)}>
                <div className="split">
                  <label className="field">
                    {t("First name")}
                    <input
                      name="firstName"
                      defaultValue={data.profile.firstName}
                      required
                    />
                  </label>
                  <label className="field">
                    {t("Last name")}
                    <input
                      name="lastName"
                      defaultValue={data.profile.lastName}
                      required
                    />
                  </label>
                </div>
                <label className="field">
                  {t("Email")}
                  <input
                    type="email"
                    name="email"
                    defaultValue={data.profile.email}
                    required
                  />
                </label>
                <label className="field">
                  {t("Current password")}
                  <input
                    type="password"
                    name="currentPassword"
                    autoComplete="current-password"
                  />
                  <small>{t("Required when changing your email.")}</small>
                </label>
                <button className="button">{t("Save profile")}</button>
              </form>
            </section>
            <section className="surface">
              <h2>{t("Change password")}</h2>
              <form className="form-grid" onSubmit={(e) => void save(e, true)}>
                <label className="field">
                  {t("Current password")}
                  <input
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                  />
                </label>
                <label className="field">
                  {t("New password")}
                  <input
                    name="password"
                    type="password"
                    minLength={8}
                    autoComplete="new-password"
                    required
                  />
                </label>
                <label className="field">
                  {t("Confirm new password")}
                  <input
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    required
                  />
                </label>
                <button className="button">{t("Update password")}</button>
              </form>
            </section>
          </>
        )
      )}
    </main>
  );
}

export default function SettingsPage() {
  return (
    <PageShell>
      <Settings />
    </PageShell>
  );
}
