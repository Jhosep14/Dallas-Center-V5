"use client";
import type { Classwork } from "@/graphql/classroom.types";
import layout from "./activities.module.css";
import Link from "next/link";
import { useRef, useState } from "react";
import { action, useResource } from "@/graphql/useResource";
import { mvc as m } from "@/styles/mvc";
import { AccessGate } from "@/views/components/AccessGate";
import { useAccount } from "@/views/components/AccountProvider";
import { LoadError } from "@/views/components/LoadError";
import { GroupBanner } from "@/views/classroom/components/GroupBanner";
import { PageShell } from "@/views/modules/PageShell";
import { ActivityEditor } from "./ActivityEditor";
import { ItemActions } from "./ItemActions";
import { ReplyForm } from "./ReplyForm";

export default function ActivitiesPage({ classId }: { classId: string }) {
  return (
    <PageShell>
      <Activities classId={classId} />
    </PageShell>
  );
}
export function Activities({ classId }: { classId: string }) {
  return (
    <AccessGate roles={["student", "teacher", "admin"]}>
      <ActivitiesPanel classId={classId} />
    </AccessGate>
  );
}
const publishOptions = [
  { id: "unit", icon: "unit", label: "Create a new unit" },
  { id: "post", icon: "post", label: "Add a new post" },
  { id: "material", icon: "material", label: "Add a new material" },
  { id: "link", icon: "link", label: "Add an external link" },
  { id: "video", icon: "video", label: "Add a video link" },
];
const submitOptions = [
  { id: "student-link", icon: "link", label: "Add a link" },
  { id: "student-file", icon: "material", label: "Add a file" },
];
function ActivitiesPanel({ classId }: { classId: string }) {
  const { t, locale, session } = useAccount(),
    { data, error, loading, refresh } = useResource<Classwork>(
      `/api/classwork?classId=${encodeURIComponent(classId)}`,
      { group: null, units: [], canPublish: false },
    ),
    [failure, setFailure] = useState(""),
    [editor, setEditor] = useState<string | null>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const es = locale === "es",
    options = data.canPublish ? publishOptions : submitOptions;
  async function change(
    id: string,
    kind: string,
    remove: boolean,
    title?: string,
  ) {
    try {
      setFailure("");
      await action(
        "/api/classwork",
        { classId, id, kind, remove, title },
        "PATCH",
      );
      await refresh();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : String(error));
    }
  }
  if ((loading || error) && !data.group)
    return (
      <div className={`mvc-scope mvc-page ${layout.page}`}>
        <main className={m("wrap classwork-page")}>
          {error ? (
            <LoadError message={error} retry={refresh} />
          ) : (
            t("Loading classwork…")
          )}
        </main>
      </div>
    );
  return (
    <div className={`mvc-scope mvc-page ${layout.page}`}>
      <main
        className={m("wrap classwork-page")}
        aria-labelledby="classwork-heading"
      >
        <nav
          className={m("classwork-navigation")}
          aria-label="Classroom navigation"
        >
          <Link className={m("page-text-link")} href="/classroom">
            {es ? "Aula" : "Classroom"}
          </Link>
          <span aria-current="page">{es ? "Actividades" : "Activities"}</span>
        </nav>
        <header className={m("classwork-page-heading classwork-hero")}>
          <GroupBanner level={data.group?.level || ""} />
          <div className={m("classwork-hero-copy")}>
            <p>
              {data.group?.level} · {data.group?.code}
            </p>
            <h1
              id="classwork-heading"
              className={m("page-title wrap-anywhere")}
            >
              {data.group?.name || t("Classwork")}
            </h1>
            {data.group?.period && <p>{data.group.period}</p>}
          </div>
        </header>
        <div className={m("classwork-heading-row mb-5")}>
          <h2 className={m("page-section-title")}>{t("Classwork")}</h2>
          <details className={m("classwork-create")} ref={menu}>
            <summary className={m("button button-accent")}>
              <span aria-hidden="true">+</span>
              {es ? "Crear" : "Create"}
            </summary>
            <ul className={m("classwork-create-options")} role="list">
              {options.map((option) => (
                <li key={option.id}>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      menu.current?.removeAttribute("open");
                      setFailure("");
                      setEditor(option.id);
                    }}
                  >
                    <svg
                      className="size-5 shrink-0 text-muted"
                      width="20"
                      height="20"
                      aria-hidden="true"
                    >
                      <use
                        href={`/mvc/images/classwork/create-icons.svg#${option.icon}`}
                      />
                    </svg>
                    {t(option.label)}
                  </button>
                </li>
              ))}
            </ul>
          </details>
        </div>
        {(error || failure) && !editor && (
          <p className={m("form-feedback mt-6")} role="alert">
            {error || failure}
          </p>
        )}
        {data.units.map((unit) => (
          <section
            className={m("classwork-unit")}
            key={unit.id}
            aria-labelledby={`unit-${unit.id}`}
          >
            <div className={m("classwork-item-heading classwork-unit-heading")}>
              <h3 id={`unit-${unit.id}`} className={m("classwork-unit-title")}>
                {unit.title}
              </h3>
              {data.canPublish && (
                <ItemActions
                  title={unit.title}
                  kind="unit"
                  onRename={(title) => change(unit.id, "unit", false, title)}
                  onRemove={() => change(unit.id, "unit", true)}
                />
              )}
            </div>
            {!unit.items.length && (
              <p className={m("classwork-unit-item text-sm text-muted")}>
                {es
                  ? "Aún no hay contenido en esta unidad."
                  : "No items in this unit yet."}
              </p>
            )}
            {unit.items.map((item) => (
              <article className={m("classwork-unit-item")} key={item.id}>
                <div className={m("classwork-item-heading")}>
                  <div className="min-w-0">
                    <p className="text-sm text-muted">
                      {t(
                        {
                          post: "Post",
                          material: "Study material",
                          link: "External link",
                          video: "Video link",
                        }[item.kind],
                      )}
                    </p>
                    <h4 className="font-semibold wrap-anywhere">
                      {item.title}
                    </h4>
                  </div>
                  {data.canPublish && (
                    <ItemActions
                      title={item.title}
                      kind={item.kind}
                      onRename={(title) =>
                        change(item.id, "item", false, title)
                      }
                      onRemove={() => change(item.id, "item", true)}
                    />
                  )}
                </div>
                {item.message && (
                  <p className={m("classwork-instructions")}>{item.message}</p>
                )}
                {item.file_key && (
                  <a
                    className={m(
                      "page-text-link mt-3 inline-block wrap-anywhere",
                    )}
                    href={`/api/classwork/material/${item.id}`}
                  >
                    {t("Download")} {item.file_name}
                  </a>
                )}
                {item.kind === "video" && youtube(item.url) ? (
                  <iframe
                    className={m("classwork-video")}
                    src={youtube(item.url)!}
                    title={item.title}
                    loading="lazy"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allow="encrypted-media; fullscreen; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  item.url && (
                    <a
                      className={m("classwork-link-preview")}
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <strong>{item.title} ↗</strong>
                      <span>{item.url}</span>
                    </a>
                  )
                )}
                {item.kind === "post" && (
                  <>
                    <details className={m("classwork-submissions")}>
                      <summary>
                        {es ? "Respuestas" : "Replies"} ({item.replies.length})
                      </summary>
                      <ul
                        className={m("classwork-submission-list")}
                        role="list"
                      >
                        {item.replies.map((reply) => (
                          <li key={reply.id}>
                            <p className="font-semibold">
                              {reply.first_name} {reply.last_name}
                            </p>
                            <p className={m("classwork-instructions")}>
                              {reply.message}
                            </p>
                          </li>
                        ))}
                      </ul>
                      {session?.role === "student" && (
                        <ReplyForm
                          classId={classId}
                          itemId={item.id}
                          refresh={refresh}
                        />
                      )}
                    </details>
                    <details className={m("classwork-submissions")}>
                      <summary>
                        {session?.role === "student"
                          ? t("Your submission")
                          : `${es ? "Entregas" : "Submissions"} (${item.submissions.length})`}
                      </summary>
                      {item.submissions.length ? (
                        <ul
                          className={m("classwork-submission-list")}
                          role="list"
                        >
                          {item.submissions.map((submission) => (
                            <li key={submission.id}>
                              {data.canPublish && (
                                <p className="font-semibold wrap-anywhere">
                                  {submission.first_name} {submission.last_name}
                                </p>
                              )}
                              <p className="text-sm text-muted">
                                <time dateTime={submission.submitted_at}>
                                  {new Intl.DateTimeFormat(locale, {
                                    dateStyle: "medium",
                                    timeStyle: "short",
                                    timeZone: "America/Lima",
                                  }).format(new Date(submission.submitted_at))}
                                </time>{" "}
                                · Lima
                              </p>
                              {submission.file_name && (
                                <a
                                  className={m(
                                    "page-text-link mt-2 inline-block wrap-anywhere",
                                  )}
                                  href={`/api/classwork/submission/${submission.id}`}
                                >
                                  {t("Download")} {submission.file_name}
                                </a>
                              )}
                              {submission.url && (
                                <a
                                  className={m(
                                    "page-text-link mt-2 inline-block",
                                  )}
                                  href={submission.url}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {t("Submitted link")}
                                </a>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted">
                          {es ? "Aún no hay entregas." : "No submissions yet."}
                        </p>
                      )}
                    </details>
                  </>
                )}
              </article>
            ))}
          </section>
        ))}
        {!data.units.length && (
          <p className={m("page-description mt-6")}>
            {t("No classwork has been published yet.")}
          </p>
        )}
        <ActivityEditor
          classId={classId}
          options={options}
          units={data.units}
          editor={editor}
          setEditor={setEditor}
          failure={failure}
          setFailure={setFailure}
          refresh={refresh}
        />
      </main>
    </div>
  );
}
function youtube(raw: string | null) {
  if (!raw) return null;
  try {
    const url = new URL(raw),
      id =
        url.hostname === "youtu.be"
          ? url.pathname.slice(1)
          : ["youtube.com", "www.youtube.com", "m.youtube.com"].includes(
                url.hostname,
              )
            ? url.searchParams.get("v") || url.pathname.split("/").pop()
            : null;
    return id && /^[\w-]{11}$/.test(id)
      ? `https://www.youtube-nocookie.com/embed/${id}`
      : null;
  } catch {
    return null;
  }
}
