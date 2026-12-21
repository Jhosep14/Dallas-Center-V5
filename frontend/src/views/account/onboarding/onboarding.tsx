"use client";
import layout from "./onboarding.module.css";
import { PageShell } from "@/views/modules/PageShell";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { action, useResource } from "@/graphql/useResource";
import { AccessGate } from "@/views/components/AccessGate";
import { useAccount } from "@/views/components/AccountProvider";
import { LoadError } from "@/views/components/LoadError";
export function Onboarding() {
  const { session } = useAccount();
  const router = useRouter();
  const isAdmin = session?.role === "admin";
  useEffect(() => {
    if (isAdmin) router.replace("/admin-dashboard");
  }, [isAdmin, router]);

  if (isAdmin) return null;
  return (
    <AccessGate>
      <LearnerForm />
    </AccessGate>
  );
}
function LearnerForm() {
  const { t } = useAccount();
  const { data, loading, error, refresh } = useResource<any>(
    "/api/onboarding",
    {
      profile: null,
    },
  );
  const [step, setStep] = useState(1),
    [failure, setFailure] = useState("");
  const { refreshSession } = useAccount();
  const router = useRouter();
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    if (step < 3) {
      setStep(step + 1);
      return;
    }
    const fd = new FormData(form),
      p: any = Object.fromEntries(fd);
    p.skills = fd.getAll("skills");
    p.promotionalEmails = fd.has("promotionalEmails");
    p.acceptedTerms = fd.has("acceptedTerms");
    try {
      await action("/api/onboarding", p);
      await refreshSession();
      router.push("/games");
    } catch (e: any) {
      setFailure(e.message);
    }
  }
  return (
    <main className="workspace narrow">
      <header className="page-heading">
        <h1>{t("Tell us how you learn.")}</h1>
        <p>{t("Complete your learner profile before your first game.")}</p>
      </header>
      {error && <LoadError message={error} retry={refresh} />}
      {failure && (
        <p className="feedback error" role="alert">
          {failure}
        </p>
      )}
      {loading ? (
        <p>{t("Loading your profile\u2026")}</p>
      ) : (
        data.profile && (
          <form className="surface form-grid" onSubmit={submit}>
            <nav className={layout.steps} aria-label={t("Profile sections")}>
              {[
                "Personal details",
                "Learning background",
                "Review and agree",
              ].map((label, i) => (
                <button
                  type="button"
                  className={step === i + 1 ? layout.active : ""}
                  key={label}
                  onClick={() => setStep(i + 1)}
                >
                  {t(label)}
                </button>
              ))}
            </nav>
            <fieldset hidden={step !== 1} disabled={false}>
              <legend>{t("Personal details")}</legend>
              <label className="field">
                {t("First name")}
                <input
                  name="firstName"
                  defaultValue={data.profile.firstName}
                  required={step === 1}
                />
              </label>
              <label className="field">
                {t("Last name")}
                <input
                  name="lastName"
                  defaultValue={data.profile.lastName}
                  required={step === 1}
                />
              </label>
              <label className="field">
                {t("Username")}
                <input
                  name="username"
                  defaultValue={data.profile.username}
                  minLength={3}
                  maxLength={24}
                  required={step === 1}
                />
              </label>
              <label className="field">
                {t("Date of birth")}
                <input
                  name="dateOfBirth"
                  type="date"
                  defaultValue={data.profile.dateOfBirth}
                  max={new Date().toISOString().slice(0, 10)}
                  required={step === 1}
                />
              </label>
              <label className="field">
                {t("Email")}
                <input
                  name="email"
                  type="email"
                  defaultValue={data.profile.email}
                  readOnly
                />
              </label>
            </fieldset>
            <fieldset hidden={step !== 2}>
              <legend>{t("Learning background")}</legend>
              <label className="field">
                {t("Time studying English")}
                <select
                  name="studyDuration"
                  defaultValue={data.profile.studyDuration || ""}
                  required={step === 2}
                >
                  <option value="">{t("Choose one")}</option>
                  {[
                    "Less than 6 months",
                    "6–12 months",
                    "1–2 years",
                    "More than 2 years",
                  ].map((v) => (
                    <option key={v} value={v}>
                      {t(v)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                {t("Where did you learn English?")}
                <input
                  name="learnedWhere"
                  defaultValue={data.profile.learnedWhere}
                  required={step === 2}
                />
              </label>
              <label className="field">
                {t("English level")}
                <select
                  name="englishLevel"
                  defaultValue={data.profile.englishLevel}
                >
                  {["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"].map(
                    (v) => (
                      <option key={v} value={v}>
                        {t(v)}
                      </option>
                    ),
                  )}
                </select>
              </label>
              <p>{t("Skills you want to improve")}</p>
              <div className="checkbox-list">
                {[
                  "Speaking",
                  "Listening",
                  "Reading",
                  "Writing",
                  "Grammar",
                  "Vocabulary",
                ].map((v) => (
                  <label key={v}>
                    <input
                      name="skills"
                      type="checkbox"
                      value={v}
                      defaultChecked={data.profile.skills.includes(v)}
                    />
                    {t(v)}
                  </label>
                ))}
              </div>
            </fieldset>
            <fieldset hidden={step !== 3}>
              <legend>{t("Ready to learn")}</legend>
              <p>
                {t(
                  "Your account is ready for games. An administrator will assign your formal class separately.",
                )}
              </p>
              <label className="check-field">
                <input
                  type="checkbox"
                  name="promotionalEmails"
                  defaultChecked={data.profile.promotionalEmails}
                />
                {t("Send me optional promotional emails.")}
              </label>
              <label className="check-field">
                <input
                  type="checkbox"
                  name="acceptedTerms"
                  defaultChecked={data.profile.acceptedTerms}
                  required={step === 3}
                />
                {t("I accept the terms and conditions.")}
              </label>
            </fieldset>
            <div className="toolbar">
              {step > 1 && (
                <button
                  className="button button-outline"
                  type="button"
                  onClick={() => setStep(step - 1)}
                >
                  {t("Back")}
                </button>
              )}
              <button className="button">
                {step < 3 ? t("Continue") : t("Save learner profile")}
              </button>
            </div>
          </form>
        )
      )}
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <PageShell>
      <Onboarding />
    </PageShell>
  );
}
