"use client";
import type { Course } from "@/graphql/classroom.types";
import layout from "./style/courses.module.css";
import { PageShell } from "@/views/modules/PageShell";
import { useState } from "react";
import { useResource } from "@/graphql/useResource";
import { mvc as m } from "@/styles/mvc";
import { useAccount } from "./components/AccountProvider";
import { LoadError } from "./components/LoadError";
import { days } from "./components/MeetingTimes";

function courseDuration(start: string, end: string, locale: string) {
  const [startYear, startMonth] = start.split("-").map(Number);
  const [endYear, endMonth] = end.split("-").map(Number);
  const months = (endYear - startYear) * 12 + endMonth - startMonth + 1;
  return new Intl.NumberFormat(locale, {
    style: "unit",
    unit: "month",
    unitDisplay: "long",
  }).format(months);
}

function courseTime(time: string) {
  const [hours, minutes] = time.split(":");
  const hour = Number(hours);
  return `${String(hour % 12 || 12).padStart(2, "0")}:${minutes} ${hour >= 12 ? "PM" : "AM"}`;
}

export function Courses() {
  const { t, locale } = useAccount(),
    [level, setLevel] = useState(""),
    [search, setSearch] = useState("");
  const { data, error, loading, refresh } = useResource<{ courses: Course[] }>(
    "/api/courses",
    {
      courses: [],
    },
  );
  const es = locale === "es",
    all = data.courses,
    visible = all.filter(
      (group) =>
        (!level || group.level === level) &&
        (!search ||
          `${group.name} ${group.code} ${group.teacher}`
            .toLowerCase()
            .includes(search.toLowerCase())),
    );
  return (
    <div className={`mvc-scope mvc-page ${layout.page}`}>
      <main>
        <div className={m("classes-banner")}>
          <div className={layout.courseHeading}>
            <h1>{es ? "Horario de clases" : "Class schedule"}</h1>
          </div>
        </div>
        <div className={m("classes-layout wrap flex items-start gap-10 py-10")}>
          <nav
            className={m("classes-filter flex-1/5 p-5")}
            aria-labelledby="classes-filter-heading"
          >
            <h2
              id="classes-filter-heading"
              className="mb-4 text-base font-semibold"
            >
              {es ? "Explorar por nivel" : "Browse by level"}
            </h2>
            <label className="sr-only" htmlFor="class-search">
              {t("Search classes")}
            </label>
            <input
              id="class-search"
              className="mvc-classes-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={es ? "Buscar clases" : "Search classes"}
            />
            <ul className={m("classes-levels flex flex-wrap gap-2")}>
              {["", "A1", "A2", "B1", "B2", "C1", "C2"].map((value) => (
                <li key={value}>
                  <button
                    type="button"
                    className={m(
                      "class-filter-link flex items-center justify-between gap-2",
                    )}
                    aria-current={value === level ? "page" : undefined}
                    onClick={() => setLevel(value)}
                  >
                    <span>{value || t("All levels")}</span>
                    <span
                      className={m("class-filter-count text-xs tabular-nums")}
                    >
                      {value
                        ? all.filter((group) => group.level === value).length
                        : all.length}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <section
            className="min-w-0 flex-4/5"
            aria-labelledby="classes-results-heading"
          >
            <h2 id="classes-results-heading" className="sr-only">
              {t("Class groups")}
            </h2>
            {error ? (
              <LoadError message={error} retry={refresh} />
            ) : loading ? (
              <p role="status">{t("Loading classes…")}</p>
            ) : visible.length ? (
              <div className={m("classes-grid grid gap-4")}>
                {visible.map((group) => (
                  <article
                    id={`class-${group.id}`}
                    className={m("class-card min-w-0 p-5")}
                    key={group.id}
                  >
                    <header className={layout.groupHeading}>
                      <h3
                        className={m("class-card-title text-xl font-semibold")}
                      >
                        {group.name}
                      </h3>
                      <p
                        className={m(
                          "class-card-price text-sm font-semibold tabular-nums",
                        )}
                      >
                        ${Number(group.monthly_price).toFixed(2)}{" "}
                        {es ? "/ mes" : "/ month"}
                      </p>
                    </header>
                    <dl className={m("class-details mt-5 grid gap-3 text-sm")}>
                      <div>
                        <dt>{t("Level")}</dt>
                        <dd>{group.level}</dd>
                      </div>
                      <div>
                        <dt>{es ? "Código del grupo" : "Group code"}</dt>
                        <dd>{group.code}</dd>
                      </div>
                      <div>
                        <dt>{t("Teacher")}</dt>
                        <dd>{group.teacher}</dd>
                      </div>
                      <div>
                        <dt>{es ? "Duración" : "Duration"}</dt>
                        <dd>
                          {courseDuration(
                            group.start_date,
                            group.end_date,
                            locale,
                          )}
                        </dd>
                      </div>
                      <div className={m("class-card-dates col-span-full")}>
                        <dt>{t("Dates")}</dt>
                        <dd>
                          <time dateTime={group.start_date}>
                            {group.start_date}
                          </time>{" "}
                          {es ? "a" : "to"}{" "}
                          <time dateTime={group.end_date}>
                            {group.end_date}
                          </time>
                        </dd>
                      </div>
                    </dl>
                    <div className={m("class-card-schedule mt-5 pt-4 text-sm")}>
                      <span
                        className={m("class-teacher-photo")}
                        aria-hidden="true"
                      >
                        <img
                          src="/mvc/images/teacher-avatar.webp"
                          width={100}
                          height={100}
                          alt=""
                          loading="lazy"
                          decoding="async"
                        />
                      </span>
                      <h4 className="mb-2 font-semibold">
                        {t("Weekly meetings")}
                      </h4>
                      {group.schedule.length ? (
                        <ul>
                          {group.schedule.map((meeting) => (
                            <li className={layout.scheduleRow} key={meeting.id}>
                              <span>{t(days[meeting.weekday])}</span>
                              <span className="tabular-nums">
                                {courseTime(meeting.start_time)} -{" "}
                                {courseTime(meeting.end_time)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p>{t("No meeting times listed.")}</p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className={m("class-card p-6")}>
                <h3 className="text-xl font-semibold">
                  {t("No classes match your search.")}
                </h3>
                <button
                  className={m(
                    "class-reset mt-3 inline-block font-semibold underline underline-offset-4",
                  )}
                  onClick={() => {
                    setLevel("");
                    setSearch("");
                  }}
                >
                  {es ? "Mostrar todos los grupos" : "Show all groups"}
                </button>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function CoursesPage() {
  return (
    <PageShell>
      <Courses />
    </PageShell>
  );
}
