"use client";
import layout from "./dashboard.module.css";
import Link from "next/link";
import { AccessGate } from "@/views/components/AccessGate";
import { LoadError } from "@/views/components/LoadError";
import { Directory } from "./Directory";
import { Groups } from "./Groups";
import { Assignments } from "./Assignments";
import { LearningHistory } from "./LearningHistory";
import { useDashboard } from "./useDashboard";
export function Dashboard({ admin = false }: { admin?: boolean }) {
  return (
    <AccessGate roles={admin ? ["admin"] : ["teacher"]}>
      <DashboardContent admin={admin} />
    </AccessGate>
  );
}
function DashboardContent({ admin }: { admin: boolean }) {
  const dashboard = useDashboard(admin);
  const { t, loadError, refresh, error, feedback } = dashboard;
  return (
    <main className={`workspace ${layout.dashboard}`}>
      <header className="page-heading">
        <h1>{admin ? t("Administration.") : t("Your students.")}</h1>
        <p>
          {admin
            ? t("Accounts, classes, schedules and learning.")
            : t("Classwork and learning for the groups you teach.")}
        </p>
      </header>
      <nav className="section-nav">
        <a href="#directory">{t("Directory")}</a>
        <a href="#groups">{t("Classes")}</a>
        <a href="#assignments">{t("Game assignments")}</a>
        <a href="#learning">{t("Learning history")}</a>
        {admin && <Link href="/admin-console">{t("Developer Console")}</Link>}
      </nav>
      {loadError && <LoadError message={loadError} retry={refresh} />}
      {error && (
        <p className="feedback error" role="alert">
          {error}
        </p>
      )}
      {feedback && (
        <p className="feedback" role="status">
          {feedback}
        </p>
      )}
      <Directory {...dashboard} />
      <Groups {...dashboard} />
      <Assignments {...dashboard} />
      <LearningHistory {...dashboard} />
    </main>
  );
}
