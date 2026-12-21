"use client";
import layout from "./components/dashboard.module.css";
import { PageShell } from "@/views/modules/PageShell";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { useResource } from "@/graphql/useResource";
import { AccessGate } from "@/views/components/AccessGate";
import { AuditHistoryViewer } from "./console/AuditHistoryViewer";
const BrowserReview = dynamic(
  () =>
    import("./console/browser-image-review/BrowserImageReviewDashboard").then(
      (m) => m.BrowserImageReviewDashboard,
    ),
  { loading: () => <p>Loading image review…</p> },
);
const HiddenReview = dynamic(
  () =>
    import("./console/hidden-image-review/HiddenWordImageReviewDashboard").then(
      (m) => m.HiddenWordImageReviewDashboard,
    ),
  { loading: () => <p>Loading image review…</p> },
);
const StrandsReview = dynamic(
  () =>
    import("./console/StrandsAuditDashboard").then(
      (m) => m.StrandsAuditDashboard,
    ),
  { loading: () => <p>Loading Strands audit…</p> },
);
export function Console() {
  return (
    <AccessGate roles={["admin"]}>
      <ConsoleContent />
    </AccessGate>
  );
}
function ConsoleContent() {
  const [tab, setTab] = useState("browser");
  const audit = useResource<any>(
    tab === "audit" ? "/api/developer/audit" : null,
    { audit: [] },
  );
  return (
    <main className={`workspace ${layout.dashboard}`}>
      <header className="page-heading">
        <h1>Developer Console.</h1>
        <p>Content review and technical learning tools.</p>
        <Link href="/admin-dashboard" className="text-link">
          Accounts, classes and assignments →
        </Link>
      </header>
      <nav className="section-nav">
        {[
          ["browser", "Browser images"],
          ["hidden", "Hidden Words images"],
          ["strands", "Strands audit"],
          ["audit", "Audit history"],
        ].map(([key, label]) => (
          <button
            className="text-button"
            aria-pressed={tab === key}
            key={key}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </nav>
      {tab === "browser" && <BrowserReview />}
      {tab === "hidden" && <HiddenReview />}
      {tab === "strands" && <StrandsReview />}
      {tab === "audit" && (
        <AuditHistoryViewer
          audit={audit.data.audit || []}
          loading={audit.loading}
          onRefresh={() => void audit.refresh()}
        />
      )}
    </main>
  );
}

export default function DeveloperDashboardPage() {
  return (
    <PageShell>
      <Console />
    </PageShell>
  );
}
