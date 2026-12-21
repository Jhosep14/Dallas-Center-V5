"use client";
import type { ClassroomCard } from "@/graphql/classroom.types";
import layout from "./style/classroom.module.css";
import { PageShell } from "@/views/modules/PageShell";
import Link from "next/link";
import { useResource } from "@/graphql/useResource";
import { mvc as m } from "@/styles/mvc";
import { AccessGate } from "./components/AccessGate";
import { useAccount } from "./components/AccountProvider";
import { LoadError } from "./components/LoadError";
import { GroupBanner } from "./classroom/components/GroupBanner";
export function Classroom() {
  return (
    <AccessGate roles={["student", "teacher", "admin"]}>
      <ClassList />
    </AccessGate>
  );
}
function ClassList() {
  const { t, locale } = useAccount(),
    { data, error, loading, refresh } = useResource<{
      groups: ClassroomCard[];
    }>("/api/classroom?view=cards", {
      groups: [],
    });
  const es = locale === "es";
  return (
    <div className={`mvc-scope mvc-page ${layout.page}`}>
      <main
        className={m("wrap classwork-page")}
        aria-labelledby="classroom-heading"
      >
        <h1 id="classroom-heading" className={m("page-title")}>
          {es ? "Aula" : "Classroom"}
        </h1>
        {error ? (
          <LoadError message={error} retry={refresh} />
        ) : loading ? (
          <p className={m("page-description mt-6")} role="status">
            {t("Loading your classes…")}
          </p>
        ) : (
          <ul className={m("classroom-grid")} role="list">
            {data.groups.map((group, index: number) => (
              <li
                id={`class-${group.id}`}
                className="min-w-0 scroll-mt-6"
                key={group.id}
              >
                <Link
                  className={m("classroom-card")}
                  href={`/classroom/${group.id}/activities`}
                  aria-labelledby={`class-title-${group.id}`}
                >
                  <div className={m("classroom-card-banner")}>
                    <GroupBanner
                      level={group.level}
                      lazy={index > 2}
                      sizes="(max-width: 639px) calc(100vw - 40px), (max-width: 1023px) 50vw, 33vw"
                    />
                    <div className={m("classroom-card-identity")}>
                      <h2
                        className="text-base font-semibold wrap-anywhere"
                        id={`class-title-${group.id}`}
                      >
                        {group.name}
                      </h2>
                      <p className="mt-1 text-sm">{group.period}</p>
                    </div>
                  </div>
                  <div className={m("classroom-card-summary")}>
                    {group.latest?.unit && (
                      <h3 className="font-semibold wrap-anywhere">
                        {group.latest.unit}
                      </h3>
                    )}
                    <dl>
                      <dt className="text-lg font-bold text-muted">
                        {es ? "Actividad" : "Activity"}
                      </dt>
                      <dd className="mt-1 text-sm wrap-anywhere">
                        {group.latest?.title ||
                          (es ? "Aún no hay actividades" : "No activity yet")}
                      </dd>
                    </dl>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {!error && !loading && !data.groups.length && (
          <p className={m("page-description mt-6")}>
            {t("No class is assigned to your account yet.")}
          </p>
        )}
      </main>
    </div>
  );
}

export default function ClassroomPage() {
  return (
    <PageShell>
      <Classroom />
    </PageShell>
  );
}
