"use client";
import { AccessGate } from "@/views/components/AccessGate";
import { useAccount } from "@/views/components/AccountProvider";
import { PageShell } from "@/views/modules/PageShell";

import { apiFetch } from "@/graphql/client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { cx } from "@/styles/cx";
import type {
  BrowserActivityEvent,
  ExamActivityState,
  ExamTabActivity,
  SerializedAttempt,
  TeacherAttemptRow,
} from "@/views/test/types";
import {
  playSpeakingTimer,
  SpeakingTimer,
} from "@/views/test/components/SpeakingTimer";
import styles from "@/views/style/test.module.css";
import dashboard from "./testing-dashboard.module.css";

function formatDate(value: string | null | undefined): string {
  if (!value) return "Not submitted";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function websiteLabel(website: string) {
  return (
    (
      {
        "new-tab": "New tab",
        browser: "Browser page",
        "local-file": "Local file",
      } as Record<string, string>
    )[website] ?? website
  );
}

const activityLabel = (state: ExamActivityState | null) =>
  state === "warning"
    ? "Alert shown"
    : state === "hidden"
      ? "Tab hidden"
      : state === "unfocused"
        ? "Window unfocused"
        : "In exam";

export function TestingDashboard({
  canEditExams = false,
}: {
  canEditExams?: boolean;
}) {
  const [attempts, setAttempts] = useState<TeacherAttemptRow[]>([]);
  const [selected, setSelected] = useState<SerializedAttempt | null>(null);
  const [scores, setScores] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [saveMessage, setSaveMessage] = useState("");
  const [gradeError, setGradeError] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activity, setActivity] = useState<BrowserActivityEvent[]>([]);
  const [tabActivity, setTabActivity] = useState<ExamTabActivity[]>([]);
  const [updatedAt, setUpdatedAt] = useState(0);
  const [liveError, setLiveError] = useState("");
  const [search, setSearch] = useState("");
  const [paper, setPaper] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [deleteTargets, setDeleteTargets] = useState<TeacherAttemptRow[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [recordMessage, setRecordMessage] = useState("");
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const reviewDialog = useRef<HTMLDialogElement>(null);
  const removedIds = useRef(new Set<string>());
  const selectAll = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (deleteTargets.length) deleteDialog.current?.showModal();
  }, [deleteTargets]);

  const fetchAttempts = useCallback(async () => {
    const response = await apiFetch("/api/test/teacher/attempts", {
      cache: "no-store",
    });
    const data = (await response.json()) as {
      attempts?: TeacherAttemptRow[];
      serverTime?: number;
      error?: { message?: string };
    };
    if (!response.ok)
      throw new Error(data.error?.message ?? "Could not load submissions.");
    return {
      attempts: (data.attempts ?? []).filter(
        (row) => !removedIds.current.has(row.id),
      ),
      serverTime: data.serverTime ?? Date.now(),
    };
  }, []);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchAttempts();
      setAttempts(data.attempts);
      setUpdatedAt(data.serverTime);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load submissions.",
      );
    } finally {
      setLoading(false);
    }
  }, [fetchAttempts]);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const data = await fetchAttempts();
        if (!cancelled) {
          setAttempts(data.attempts);
          setUpdatedAt(data.serverTime);
          setLiveError("");
        }
      } catch (err) {
        if (!cancelled)
          setLiveError(
            err instanceof Error
              ? err.message
              : "Live updates interrupted. Reconnecting…",
          );
      } finally {
        if (!cancelled) {
          setLoading(false);
          timer = setTimeout(poll, 3000);
        }
      }
    }
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [fetchAttempts]);

  const selectedId = selected?.id;
  useEffect(() => {
    if (selectedId && !reviewDialog.current?.open)
      reviewDialog.current?.showModal();
  }, [selectedId]);

  useEffect(() => {
    if (!selectedId) return;
    const id = selectedId;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const response = await apiFetch(
          `/api/test/teacher/attempts/${encodeURIComponent(id)}`,
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const data = (await response.json()) as {
          attempt: SerializedAttempt;
          activity: BrowserActivityEvent[];
          tabActivity?: ExamTabActivity[];
        };
        if (!cancelled) {
          setActivity(data.activity);
          setTabActivity(data.tabActivity ?? []);
          setSelected((current) =>
            current?.id === id && current.status === "in-progress"
              ? data.attempt
              : current,
          );
        }
      } catch {
        /* The next poll retries a dropped connection. */
      }
    }, 3000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedId]);

  const openDetail = async (id: string) => {
    setError("");
    setGradeError("");
    setSaveMessage("");
    try {
      const response = await apiFetch(
        `/api/test/teacher/attempts/${encodeURIComponent(id)}`,
        { cache: "no-store" },
      );
      const data = (await response.json()) as {
        attempt?: SerializedAttempt;
        activity?: BrowserActivityEvent[];
        tabActivity?: ExamTabActivity[];
        error?: { message?: string };
      };
      if (!response.ok || !data.attempt)
        throw new Error(data.error?.message ?? "Could not load attempt.");
      const detail = data.attempt;
      setSelected(detail);
      setActivity(data.activity ?? []);
      setTabActivity(data.tabActivity ?? []);
      setScores({});
      setFeedback(detail.result?.feedback ?? "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not open submission.",
      );
    }
  };

  const submitGrade = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected) return;
    setSaving(true);
    setSaveMessage("");
    setGradeError("");
    try {
      const numericScores: Record<string, number> = {};
      for (const [id, raw] of Object.entries(scores)) {
        if (!raw.trim())
          throw new Error("Enter a score for each exercise you changed.");
        numericScores[id] = Number(raw);
      }
      const response = await apiFetch(
        `/api/test/teacher/attempts/${encodeURIComponent(selected.id)}/grade`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scores: numericScores, feedback }),
        },
      );
      const data = (await response.json()) as {
        attempt?: SerializedAttempt;
        error?: { message?: string };
      };
      if (!response.ok || !data.attempt)
        throw new Error(data.error?.message ?? "Could not save grade.");
      setSelected(data.attempt);
      setScores({});
      setSaveMessage("Scores and feedback saved.");
      await loadList();
    } catch (err) {
      setGradeError(
        err instanceof Error ? err.message : "Could not save mark.",
      );
    } finally {
      setSaving(false);
    }
  };

  const closeReview = () => {
    if (saving) return;
    reviewDialog.current?.close();
    setSelected(null);
  };

  const closeDelete = () => {
    if (deleting) return;
    deleteDialog.current?.close();
    setDeleteTargets([]);
  };

  const deleteRecord = async () => {
    if (!deleteTargets.length || deleting) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const ids = deleteTargets.map((row) => row.id);
      const response = await apiFetch("/api/test/teacher/attempts", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptIds: ids }),
      });
      const data = (await response.json()) as {
        deletedCount?: number;
        error?: { message?: string };
      };
      if (!response.ok)
        throw new Error(
          data.error?.message ?? "Could not delete these records. Try again.",
        );
      ids.forEach((id) => removedIds.current.add(id));
      setAttempts((current) => current.filter((row) => !ids.includes(row.id)));
      setCheckedIds((current) => current.filter((id) => !ids.includes(id)));
      setSelected((current) =>
        current && ids.includes(current.id) ? null : current,
      );
      const count = data.deletedCount ?? ids.length;
      setRecordMessage(
        count
          ? `${count} test ${count === 1 ? "record deleted" : "records deleted"}.`
          : "The selected records had already been removed.",
      );
      deleteDialog.current?.close();
      setDeleteTargets([]);
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : "Could not delete these records. Try again.",
      );
    } finally {
      setDeleting(false);
    }
  };

  const history = [...activity, ...tabActivity]
    .sort((a, b) => b.occurredAt - a.occurredAt)
    .slice(0, 100);
  const showTabDetails = attempts.some(
    (row) => !row.isPreview && row.activeTab,
  );
  const canMark = Boolean(
    selected &&
    selected.questions.length > 0 &&
    selected.questions.every((q) => q.type !== "speaking") &&
    selected.status !== "in-progress",
  );
  const papers = [
    ...new Map(attempts.map((row) => [row.examId, row.title])).entries(),
  ];
  const filtered = attempts.filter(
    (row) =>
      (!search.trim() ||
        row.studentName
          .toLocaleLowerCase()
          .includes(search.trim().toLocaleLowerCase())) &&
      (!paper || row.examId === paper) &&
      (!statusFilter ||
        (statusFilter === "needs-review"
          ? row.gradingStatus === "needs-review"
          : statusFilter === "finished"
            ? row.status !== "in-progress"
            : row.status === statusFilter)),
  );
  const checkedRows = filtered.filter((row) => checkedIds.includes(row.id));
  const allVisibleChecked =
    filtered.length > 0 &&
    checkedRows.length === Math.min(filtered.length, 100);
  useEffect(() => {
    if (selectAll.current)
      selectAll.current.indeterminate =
        checkedRows.length > 0 && !allVisibleChecked;
  }, [checkedRows.length, allVisibleChecked]);

  const confirmDelete = (rows: TeacherAttemptRow[]) => {
    setDeleteError("");
    setDeleteTargets(rows);
  };

  return (
    <div className={`${styles.shell} ${dashboard.shell}`}>
      <div className={styles.headingRow}>
        <div>
          <h1 className={styles.title}>Testing dashboard</h1>
          <p className={styles.subtitle}>
            Monitor tab switches, review answers, and manage student test
            records.
          </p>
        </div>
        <div className={styles.actionsRow}>
          {canEditExams && (
            <Link className={styles.secondaryBtn} href="/test/admin">
              Edit exams
            </Link>
          )}
          <Link className={styles.ghostBtn} href="/test/extension">
            Monitoring setup
          </Link>
          <button
            className={styles.secondaryBtn}
            type="button"
            onClick={() => loadList()}
          >
            Refresh
          </button>
          <Link className={styles.primaryBtn} href="/test">
            Back to Test portal
          </Link>
        </div>
      </div>

      {error && (
        <div className={cx(styles, "notice", "noticeError")} role="alert">
          {error}
        </div>
      )}
      {recordMessage && (
        <p className={`${styles.notice} ${styles.noticeSuccess}`} role="status">
          {recordMessage}
        </p>
      )}

      <p
        className={styles.monitorStatus}
        role={liveError ? "status" : undefined}
      >
        {liveError
          ? `${liveError} Reconnecting…`
          : updatedAt
            ? `Live updates every 3 seconds · Updated ${new Date(updatedAt).toLocaleTimeString()}`
            : "Connecting live status…"}
      </p>
      <section aria-label="Student test records" className={dashboard.records}>
        <div className={cx(styles, "headingRow", "mb-3!")}>
          <h2 className={styles.examTitle}>Test records</h2>
          <span className={styles.badge}>
            {filtered.length} of {attempts.length} records
          </span>
        </div>
        <div className={dashboard.filters}>
          <label className={styles.field}>
            Student name
            <input
              type="search"
              className={styles.input}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setCheckedIds([]);
              }}
              placeholder="Search students"
            />
          </label>
          <label className={styles.field}>
            Paper
            <select
              className={styles.input}
              value={paper}
              onChange={(event) => {
                setPaper(event.target.value);
                setCheckedIds([]);
              }}
            >
              <option value="">All papers</option>
              {papers.map(([id, title]) => (
                <option key={id} value={id}>
                  {title}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.field}>
            Status
            <select
              className={styles.input}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setCheckedIds([]);
              }}
            >
              <option value="">All statuses</option>
              <option value="in-progress">In progress</option>
              <option value="finished">Finished</option>
              <option value="needs-review">Needs marking</option>
            </select>
          </label>
        </div>
        {filtered.length > 0 && (
          <div className={dashboard.selectionBar}>
            <label className={dashboard.selectionLabel}>
              <input
                ref={selectAll}
                type="checkbox"
                checked={allVisibleChecked}
                disabled={loading || deleting}
                onChange={(event) =>
                  setCheckedIds(
                    event.target.checked
                      ? filtered.slice(0, 100).map((row) => row.id)
                      : [],
                  )
                }
              />
              Select{" "}
              {filtered.length > 100 ? "first 100 visible" : "all visible"}{" "}
              records
            </label>
            <span>{checkedRows.length} selected</span>
            <div className={dashboard.rowActions}>
              <button
                className={styles.ghostBtn}
                type="button"
                disabled={!checkedRows.length || deleting}
                onClick={() => setCheckedIds([])}
              >
                Clear selection
              </button>
              <button
                className={dashboard.deleteBtn}
                type="button"
                disabled={!checkedRows.length || deleting}
                onClick={() => confirmDelete(checkedRows)}
              >
                Delete selected ({checkedRows.length})
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <p className={styles.examDesc}>Loading attempts…</p>
        ) : liveError && attempts.length === 0 ? (
          <p className={styles.examDesc}>
            Test records are unavailable. Retrying automatically, or select
            Refresh to try now.
          </p>
        ) : attempts.length === 0 ? (
          <p className={styles.examDesc}>
            No exam attempts have been started yet.
          </p>
        ) : filtered.length === 0 ? (
          <p className={styles.examDesc}>
            No records match these filters. Try another name, paper, or status.
          </p>
        ) : (
          <div className={styles.tableWrap}>
            <table className={`${styles.table} ${dashboard.table}`}>
              <thead>
                <tr>
                  <th scope="col">Select</th>
                  <th scope="col">Student</th>
                  <th scope="col">Paper</th>
                  <th scope="col">Status</th>
                  <th scope="col">Score</th>
                  <th scope="col">Alerts shown</th>
                  <th scope="col">Live status</th>
                  {showTabDetails && <th scope="col">Tab / website</th>}
                  <th scope="col">Submitted</th>
                  <th scope="col">Action</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} data-selected={checkedIds.includes(row.id)}>
                    <td data-label="Select" className={dashboard.selectionCell}>
                      <label className={dashboard.selectionLabel}>
                        <input
                          type="checkbox"
                          checked={checkedIds.includes(row.id)}
                          aria-label={`Select ${row.studentName} · ${row.title}`}
                          disabled={
                            deleting ||
                            (!checkedIds.includes(row.id) &&
                              checkedRows.length >= 100)
                          }
                          onChange={(event) =>
                            setCheckedIds((current) =>
                              event.target.checked
                                ? [...current, row.id]
                                : current.filter((id) => id !== row.id),
                            )
                          }
                        />
                      </label>
                    </td>
                    <td data-label="Student">{row.studentName}</td>
                    <td data-label="Paper">
                      {row.title}{" "}
                      {row.isPreview && (
                        <span className={styles.badge}>Teacher preview</span>
                      )}
                    </td>
                    <td data-label="Status">
                      <span
                        className={cx(
                          styles,
                          "badge",
                          row.status === "submitted" && "badgeGreen",
                        )}
                      >
                        {row.status === "in-progress"
                          ? "In progress"
                          : row.status === "submitted"
                            ? "Submitted"
                            : "Time ended"}
                      </span>
                    </td>
                    <td data-label="Score">
                      {row.section === "Speaking"
                        ? "Not scored"
                        : row.gradingStatus === "needs-review"
                          ? "Needs marking"
                          : row.status === "in-progress"
                            ? "In progress"
                            : `${row.earnedPoints ?? 0} / ${row.totalPoints}`}
                    </td>
                    <td data-label="Alerts shown">
                      {row.isPreview ? "—" : row.warningCount}
                    </td>
                    <td data-label="Live status">
                      <span
                        className={styles.activityState}
                        data-state={
                          row.status !== "in-progress"
                            ? "complete"
                            : !row.lastSeenAt ||
                                updatedAt - row.lastSeenAt > 30000
                              ? "unknown"
                              : row.browserState
                        }
                      >
                        {row.isPreview
                          ? "Teacher preview"
                          : row.status !== "in-progress"
                            ? "Finished"
                            : !row.lastSeenAt
                              ? "Waiting for student"
                              : updatedAt - row.lastSeenAt > 30000
                                ? "Connection lost"
                                : activityLabel(row.browserState)}
                      </span>
                      {!row.isPreview && (
                        <p className={styles.activityCounts}>
                          {row.hiddenCount} tab{" "}
                          {row.hiddenCount === 1 ? "switch" : "switches"} ·{" "}
                          {row.unfocusedCount} unfocused
                        </p>
                      )}
                    </td>
                    {showTabDetails && (
                      <td data-label="Tab / website" className={styles.tabCell}>
                        {row.isPreview ? (
                          "—"
                        ) : !row.activeTab ? (
                          <span className={styles.examDesc}>
                            Tab and focus monitoring
                          </span>
                        ) : (
                          <div>
                            <p className={styles.tabTitle}>
                              {row.activeTab.kind === "browser-unfocused"
                                ? "Browser unfocused"
                                : row.activeTab.title ||
                                  websiteLabel(row.activeTab.website)}
                            </p>
                            {row.activeTab.website && (
                              <p className={styles.tabWebsite}>
                                {websiteLabel(row.activeTab.website)}
                              </p>
                            )}
                            {(row.status !== "in-progress" ||
                              updatedAt - row.activeTab.lastSeenAt > 90000) && (
                              <p className={styles.tabWebsite}>
                                {row.status === "in-progress"
                                  ? "Extension disconnected · Last report"
                                  : "Last reported tab"}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                    <td data-label="Submitted">
                      {formatDate(row.submittedAt)}
                    </td>
                    <td data-label="Action">
                      <div className={dashboard.rowActions}>
                        <button
                          className={styles.ghostBtn}
                          type="button"
                          aria-label={`View ${row.studentName} · ${row.title}`}
                          onClick={() => openDetail(row.id)}
                        >
                          View
                        </button>
                        <button
                          className={dashboard.deleteBtn}
                          type="button"
                          aria-label={`Delete ${row.studentName} · ${row.title}`}
                          onClick={() => confirmDelete([row])}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className={styles.catalogNote}>
          Alerts shown counts warnings displayed in the exam. Tab switches are
          counted separately. Window unfocused can also mean the address bar or
          a browser dialog. Flags are for teacher review.
        </p>
      </section>

      {deleteTargets.length > 0 && (
        <dialog
          className={dashboard.deleteDialog}
          ref={deleteDialog}
          aria-labelledby="delete-record-title"
          aria-describedby="delete-record-description"
          onCancel={(event) => {
            event.preventDefault();
            closeDelete();
          }}
        >
          <h2 id="delete-record-title" className={styles.examTitle}>
            Delete{" "}
            {deleteTargets.length === 1
              ? "this test record"
              : `${deleteTargets.length} test records`}
            ?
          </h2>
          <ul className={dashboard.deleteList} aria-label="Records to delete">
            {deleteTargets.map((row) => (
              <li key={row.id}>
                {row.studentName} · {row.title}
              </li>
            ))}
          </ul>
          <p id="delete-record-description">
            This permanently removes the selected attempts, their answers,
            marks, and tab activity. Students can start these papers again.
          </p>
          {deleteTargets.some((row) => row.status === "in-progress") && (
            <p className={dashboard.activeDeletion}>
              {
                deleteTargets.filter((row) => row.status === "in-progress")
                  .length
              }{" "}
              active{" "}
              {deleteTargets.filter((row) => row.status === "in-progress")
                .length === 1
                ? "attempt will"
                : "attempts will"}{" "}
              be stopped.
            </p>
          )}
          {deleteError && (
            <p
              className={`${styles.notice} ${styles.noticeError}`}
              role="alert"
            >
              {deleteError}
            </p>
          )}
          <div className={dashboard.dialogActions}>
            <button
              className={styles.secondaryBtn}
              type="button"
              disabled={deleting}
              onClick={closeDelete}
            >
              Cancel
            </button>
            <button
              className={dashboard.deleteBtn}
              type="button"
              disabled={deleting}
              onClick={() => void deleteRecord()}
            >
              {deleting
                ? "Deleting…"
                : `Delete ${deleteTargets.length === 1 ? "record" : `${deleteTargets.length} records`}`}
            </button>
          </div>
        </dialog>
      )}

      {selected && (
        <dialog
          className={`${styles.modalCard} ${styles.modalCardWide} ${dashboard.reviewDialog}`}
          ref={reviewDialog}
          aria-labelledby="review-title"
          onCancel={(event) => {
            event.preventDefault();
            closeReview();
          }}
        >
          <div className={styles.headingRow}>
            <div>
              <h2 id="review-title" className={styles.examTitle}>
                {selected.title}
              </h2>
              <p className={styles.examDesc}>
                {selected.studentName} · {selected.status}
                {selected.isPreview ? " · Teacher preview" : ""}
              </p>
              {canMark && selected.result && (
                <p className={styles.examDesc} role="status">
                  Score: {selected.result.earnedPoints} /{" "}
                  {selected.result.totalPoints}
                  {selected.result.percentage !== null
                    ? ` · ${selected.result.percentage}%`
                    : " · Needs teacher marking"}
                </p>
              )}
            </div>
            <button
              className={styles.secondaryBtn}
              type="button"
              disabled={saving}
              onClick={closeReview}
            >
              Close review
            </button>
          </div>

          {!selected.isPreview && (
            <details className={styles.activityHistory}>
              <summary>
                Tab and window activity ({history.length}
                {history.length === 100 ? "+" : ""})
              </summary>
              {history.length ? (
                <ol>
                  {history.map((event, index) => (
                    <li key={`${event.occurredAt}:${index}`}>
                      <time dateTime={new Date(event.occurredAt).toISOString()}>
                        {new Date(event.occurredAt).toLocaleTimeString()}
                      </time>
                      {" · "}
                      {"state" in event
                        ? activityLabel(event.state)
                        : event.kind === "browser-unfocused"
                          ? "Browser unfocused"
                          : `${event.title || websiteLabel(event.website)} — ${websiteLabel(event.website)}`}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className={styles.examDesc}>No activity updates received.</p>
              )}
            </details>
          )}
          <div className="flex flex-col gap-[0.9rem]">
            {selected.questions.map((question, idx) => {
              const rawAnswer = selected.answers[question.id] ?? "";
              const labelled =
                question.options?.find((opt) => opt.id === rawAnswer)?.label ??
                rawAnswer;
              const rev = selected.result?.review?.find(
                (item) => item.questionId === question.id,
              );
              return (
                <div
                  key={question.id}
                  className={cx(styles, "checkRow", "flex-col gap-[0.35rem]!")}
                >
                  <strong>
                    Question {idx + 1}{" "}
                    {rev?.scoreOverridden
                      ? "· Teacher adjusted"
                      : rev?.manualReview
                        ? "· Teacher marked"
                        : ""}
                  </strong>
                  <p>{question.prompt}</p>
                  {question.type === "speaking" && (
                    <SpeakingTimer
                      timer={
                        selected.speakingTimer ?? {
                          startedAt: null,
                          deadlineAt: null,
                        }
                      }
                      serverTime={selected.serverTime}
                      canStart={selected.status === "in-progress"}
                      onStart={async () => {
                        const data = await playSpeakingTimer(selected.id);
                        setSelected(
                          (current) =>
                            current && {
                              ...current,
                              speakingTimer: data.speakingTimer,
                              serverTime: data.serverTime,
                            },
                        );
                      }}
                    />
                  )}
                  {question.type === "speaking" &&
                    selected.assets
                      .filter((asset) => question.assetIds?.includes(asset.id))
                      .map((asset) => (
                        <figure
                          key={asset.id}
                          className={styles.speakingReviewMedia}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={asset.url}
                            alt={asset.label}
                            loading="lazy"
                          />
                        </figure>
                      ))}
                  {question.type !== "speaking" && (
                    <p className={styles.examDesc}>
                      <strong>Student answer:</strong>{" "}
                      {labelled || "Unanswered"}
                    </p>
                  )}
                  {rev?.correctAnswer && (
                    <p className={styles.examDesc}>
                      <strong>Accepted answer:</strong> {rev.correctAnswer}
                    </p>
                  )}
                  {question.type !== "speaking" &&
                    rev?.earnedPoints != null &&
                    !canMark && (
                      <p className={styles.examDesc}>
                        {rev.earnedPoints} / {rev.points} points
                      </p>
                    )}
                  {canMark && (
                    <div className={dashboard.exerciseMark}>
                      <label
                        className={styles.field}
                        htmlFor={`score-${question.id}`}
                      >
                        Question {idx + 1} score (out of {question.points})
                        <input
                          id={`score-${question.id}`}
                          form="exercise-marks"
                          type="number"
                          className={styles.input}
                          min={0}
                          max={question.points}
                          step="any"
                          required
                          disabled={saving}
                          value={
                            scores[question.id] ??
                            (rev?.earnedPoints == null
                              ? ""
                              : String(rev.earnedPoints))
                          }
                          onChange={(event) =>
                            setScores((previous) => ({
                              ...previous,
                              [question.id]: event.target.value,
                            }))
                          }
                        />
                      </label>
                      {rev && !rev.manualReview && (
                        <div>
                          <p className={styles.examDesc}>
                            Automatic mark:{" "}
                            {rev.automaticEarnedPoints ?? rev.earnedPoints} /{" "}
                            {question.points}
                          </p>
                          {(rev.scoreOverridden ||
                            (scores[question.id] !== undefined &&
                              Number(scores[question.id]) !==
                                (rev.automaticEarnedPoints ??
                                  rev.earnedPoints))) && (
                            <button
                              className={styles.ghostBtn}
                              type="button"
                              disabled={saving}
                              onClick={() =>
                                setScores((previous) => ({
                                  ...previous,
                                  [question.id]: String(
                                    rev.automaticEarnedPoints ??
                                      rev.earnedPoints ??
                                      0,
                                  ),
                                }))
                              }
                            >
                              Use automatic mark
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {canMark && (
            <form
              id="exercise-marks"
              className={cx(styles, "form", "mt-6!")}
              onSubmit={submitGrade}
            >
              <h3 className={styles.examTitle}>Save exercise scores</h3>
              <p className={styles.examDesc}>
                Adjust any exercise above. The total updates when you save.
              </p>
              <label className={styles.field}>
                Feedback for student
                <textarea
                  className={styles.textarea}
                  maxLength={4000}
                  value={feedback}
                  disabled={saving}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Explain the mark and suggest one improvement."
                />
              </label>
              {saveMessage && (
                <div
                  className={cx(styles, "notice", "noticeSuccess")}
                  role="status"
                >
                  {saveMessage}
                </div>
              )}
              {gradeError && (
                <div
                  className={`${styles.notice} ${styles.noticeError}`}
                  role="alert"
                >
                  {gradeError}
                </div>
              )}
              <div className={styles.actionsRow}>
                <button
                  className={styles.primaryBtn}
                  type="submit"
                  disabled={saving}
                >
                  {saving ? "Saving…" : "Save scores and feedback"}
                </button>
              </div>
            </form>
          )}
        </dialog>
      )}
    </div>
  );
}

export default function TestingDashboardPage() {
  const { session } = useAccount();
  return (
    <PageShell>
      <AccessGate roles={["teacher", "admin"]}>
        <TestingDashboard canEditExams={session?.role === "admin"} />
      </AccessGate>
    </PageShell>
  );
}
