"use client";
import { AccessGate } from "@/views/components/AccessGate";
import { PageShell } from "@/views/modules/PageShell";

import { apiFetch } from "@/graphql/client";

import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Flag,
  Volume2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/styles/cx";
import { useExamMode } from "./test/ExamModeProvider";
import type {
  ExamAsset,
  ExamResult,
  ExamSummary,
  PublicQuestion,
  SerializedAttempt,
  TestStatusResponse,
} from "./test/types";
import { ExamAttentionWarning } from "./test/components/ExamAttentionWarning";
import { ListeningPaper } from "./test/components/ListeningPaper";
import { ReadingPaper } from "./test/components/ReadingPaper";
import { SpeakingScreen } from "./test/components/SpeakingScreen";
import styles from "./style/test.module.css";
import { useExamActivity } from "./test/components/useExamActivity";
import { useExamTabTracking } from "./test/components/useExamTabTracking";
import { WritingPaper } from "./test/components/WritingPaper";

type Phase = "loading" | "code" | "catalog" | "exam" | "result";

function formatTime(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function formatDate(value: string | null | undefined): string {
  if (!value) return "Not submitted";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function countWords(value: string): number {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function TestWorkspace() {
  const { setActive: setExamActive } = useExamMode();
  const [phase, setPhase] = useState<Phase>("loading");
  const [status, setStatus] = useState<TestStatusResponse | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [attempt, setAttempt] = useState<SerializedAttempt | null>(null);
  const [result, setResult] = useState<ExamResult | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [isPreview, setIsPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saveState, setSaveState] = useState<
    "saved" | "saving" | "retrying" | "error"
  >("saved");
  const [remainingSeconds, setRemainingSeconds] = useState(0);

  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [zoomedAsset, setZoomedAsset] = useState<ExamAsset | null>(null);

  const csrfTokenRef = useRef<string>("");
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveQueueRef = useRef<Promise<void>>(Promise.resolve());
  const dirtyVersionRef = useRef(0);
  const savedVersionRef = useRef(0);
  const attemptRef = useRef<SerializedAttempt | null>(null);
  const warningReporterRef = useRef<(() => void) | null>(null);
  const warningShown = useCallback(() => warningReporterRef.current?.(), []);
  const isPreviewRef = useRef(false);
  const lastExpiredTryRef = useRef(0);

  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioPositionsRef = useRef<Map<string, number>>(new Map());
  const currentAudioIdRef = useRef<string>("");

  useEffect(() => {
    setExamActive(phase === "exam");
    return () => setExamActive(false);
  }, [phase, setExamActive]);

  useEffect(() => {
    attemptRef.current = attempt;
  }, [attempt]);

  useEffect(() => {
    isPreviewRef.current = isPreview;
  }, [isPreview]);

  const apiCall = useCallback(
    async <T,>(
      path: string,
      options: RequestInit & { jsonBody?: unknown } = {},
    ): Promise<T> => {
      const headers = new Headers(options.headers);
      headers.set("Accept", "application/json");
      if (options.jsonBody !== undefined) {
        headers.set("Content-Type", "application/json");
      }
      const method = (options.method ?? "GET").toUpperCase();
      if (!["GET", "HEAD"].includes(method) && csrfTokenRef.current) {
        headers.set("X-CSRF-Token", csrfTokenRef.current);
      }

      let response: Response;
      try {
        response = await apiFetch(path, {
          ...options,
          headers,
          credentials: "same-origin",
          body:
            options.jsonBody !== undefined
              ? JSON.stringify(options.jsonBody)
              : options.body,
        });
      } catch {
        throw new Error(
          "Cannot reach the exam server. Check your connection and try again.",
        );
      }

      const data = (await response.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      if (!response.ok) {
        const errObj = data.error as
          { message?: string; code?: string } | string | undefined;
        const message =
          typeof errObj === "string"
            ? errObj
            : (errObj?.message ??
              (typeof data.message === "string"
                ? data.message
                : "The request could not be completed."));
        const err = new Error(message) as Error & {
          status?: number;
          code?: string;
        };
        err.status = response.status;
        err.code = typeof errObj === "object" ? errObj?.code : undefined;
        throw err;
      }
      return data as T;
    },
    [],
  );

  const loadStatus = useCallback(async () => {
    const data = await apiCall<TestStatusResponse>("/api/test/status");
    setStatus(data);
    csrfTokenRef.current = data.csrfToken ?? "";
    if (data.studentName && !nameInput) {
      setNameInput(data.studentName);
    }
    return data;
  }, [apiCall, nameInput]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await loadStatus();
        if (cancelled) return;
        setPhase(data.hasAccess ? "catalog" : "code");
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : "Could not connect to the exam server.",
          );
          setPhase("code");
        }
      }
    })();

    return () => {
      cancelled = true;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recordRemoved = useCallback(
    (id: string) => {
      if (attemptRef.current?.id !== id) return;
      attemptRef.current = null;
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      savedVersionRef.current = dirtyVersionRef.current;
      setSaveState("saved");
      setAttempt(null);
      setResult(null);
      setShowSubmitDialog(false);
      setPhase("catalog");
      setError(
        "Your teacher removed this test record. You can start the paper again.",
      );
      void loadStatus().catch(() => {});
    },
    [loadStatus],
  );

  const activeStudentAttempt =
    phase === "exam" && !isPreview ? attempt?.id : undefined;
  const tabConnection = useExamTabTracking(activeStudentAttempt, csrfTokenRef);
  const activityConnection = useExamActivity(
    activeStudentAttempt,
    csrfTokenRef,
    attempt?.serverTime,
    recordRemoved,
    warningReporterRef,
  );

  const saveAnswers = useCallback(async () => {
    const current = attemptRef.current;
    if (!current || current.status !== "in-progress") return;
    const version = dirtyVersionRef.current;
    setSaveState("saving");

    const runSave = async () => {
      const prefix = isPreviewRef.current
        ? "/api/test/preview/attempts"
        : "/api/test/attempts";
      const data = await apiCall<{ attempt: SerializedAttempt }>(
        `${prefix}/${encodeURIComponent(current.id)}`,
        {
          method: "PATCH",
          jsonBody: {
            answers: current.answers,
            flagged: current.flagged,
          },
        },
      );
      if (data.attempt.status !== "in-progress") {
        setAttempt(data.attempt);
        setResult(data.attempt.result ?? null);
        setPhase("result");
        return;
      }
      if (dirtyVersionRef.current === version) {
        savedVersionRef.current = version;
        setSaveState("saved");
      }
    };

    saveQueueRef.current = saveQueueRef.current
      .then(runSave, runSave)
      .catch((err) => {
        setSaveState("error");
        setError(
          err instanceof Error
            ? err.message
            : "Saving failed. Retrying shortly.",
        );
      });

    return saveQueueRef.current;
  }, [apiCall]);

  const scheduleAutosave = useCallback(() => {
    dirtyVersionRef.current += 1;
    setSaveState("saving");
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(() => {
      saveAnswers().catch(() => {});
    }, 450);
  }, [saveAnswers]);

  const handleSubmitExam = useCallback(async () => {
    const current = attemptRef.current;
    if (!current) return;
    setBusy(true);
    setError("");
    try {
      const prefix = isPreviewRef.current
        ? "/api/test/preview/attempts"
        : "/api/test/attempts";
      const data = await apiCall<{
        attempt: SerializedAttempt;
        result: ExamResult | null;
      }>(`${prefix}/${encodeURIComponent(current.id)}/submit`, {
        method: "POST",
        jsonBody: {
          answers: current.answers,
          flagged: current.flagged,
        },
      });
      savedVersionRef.current = dirtyVersionRef.current;
      setSaveState("saved");
      setAttempt(data.attempt);
      setResult(data.result ?? data.attempt.result ?? null);
      setShowSubmitDialog(false);
      setPhase("result");
      await loadStatus();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit your exam.",
      );
    } finally {
      setBusy(false);
    }
  }, [apiCall, loadStatus]);

  // Countdown timer
  useEffect(() => {
    if (
      phase !== "exam" ||
      !attempt?.deadlineAt ||
      attempt.questions[0]?.type === "speaking"
    )
      return;
    const update = () => {
      const left = Math.max(
        0,
        Math.ceil(
          (new Date(attempt.deadlineAt!).getTime() - Date.now()) / 1000,
        ),
      );
      setRemainingSeconds(left);
      if (left <= 0 && Date.now() - lastExpiredTryRef.current > 3000) {
        lastExpiredTryRef.current = Date.now();
        handleSubmitExam().catch(() => {});
      }
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [phase, attempt?.deadlineAt, attempt?.questions, handleSubmitExam]);

  // The browser supplies its own confirmation for a page close or reload.
  useEffect(() => {
    const onBeforeUnload = (event: BeforeUnloadEvent) => {
      if (phase === "exam" && !isPreview && attempt?.status === "in-progress") {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [phase, isPreview, attempt?.status]);

  // Audio player sync for current Listening question
  const currentQuestion: PublicQuestion | undefined =
    attempt?.questions?.[questionIndex];
  const currentAudioAsset = useMemo(() => {
    if (phase !== "exam" || !attempt || !currentQuestion) return null;
    const assets = currentQuestion.assetIds
      ?.map((id) =>
        attempt.assets.find((a) => a.id === id || a.filename === id),
      )
      .filter((a): a is ExamAsset => Boolean(a));
    return (
      assets?.find(
        (a) =>
          a.kind === "audio" ||
          a.contentType?.startsWith("audio/") ||
          /\.(mp3|wav|m4a)$/i.test(a.filename),
      ) ?? null
    );
  }, [phase, attempt, currentQuestion]);

  useEffect(() => {
    const player = audioElRef.current;
    if (!player) return;
    if (!currentAudioAsset || !attempt || phase !== "exam") {
      player.pause();
      return;
    }
    const audioKey = `${attempt.id}:${currentAudioAsset.id}`;
    if (currentAudioIdRef.current !== audioKey) {
      if (currentAudioIdRef.current) {
        audioPositionsRef.current.set(
          currentAudioIdRef.current,
          player.currentTime,
        );
      }
      player.pause();
      currentAudioIdRef.current = audioKey;
      player.src = currentAudioAsset.url ?? "";
      const remembered = audioPositionsRef.current.get(audioKey) ?? 0;
      const restore = () => {
        if (remembered > 0 && remembered < player.duration) {
          player.currentTime = remembered;
        }
      };
      player.addEventListener("loadedmetadata", restore, { once: true });
    }
  }, [attempt, currentAudioAsset, phase]);

  const handleUnlockCode = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await apiCall("/api/test/access", {
        method: "POST",
        jsonBody: {
          code: codeInput.trim(),
          studentName: nameInput.trim(),
        },
      });
      await loadStatus();
      setPhase("catalog");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not verify the access code.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleResetCodeSession = async () => {
    setBusy(true);
    setError("");
    try {
      await apiCall("/api/test/access", { method: "DELETE" });
      setAttempt(null);
      setCodeInput("");
      setNameInput("");
      await loadStatus();
      setPhase("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset access.");
    } finally {
      setBusy(false);
    }
  };

  const openExam = async (exam: ExamSummary, preview: boolean) => {
    setBusy(true);
    setError("");
    try {
      const prefix = preview
        ? "/api/test/preview/attempts"
        : "/api/test/attempts";
      const existingId = preview ? exam.previewAttemptId : exam.activeAttemptId;
      const data = existingId
        ? await apiCall<{ attempt: SerializedAttempt }>(
            `${prefix}/${encodeURIComponent(existingId)}`,
          )
        : await apiCall<{ attempt: SerializedAttempt }>(prefix, {
            method: "POST",
            jsonBody: { examId: exam.id },
          });
      setIsPreview(preview);
      setAttempt(data.attempt);
      setResult(data.attempt.result ?? null);
      setQuestionIndex(0);
      dirtyVersionRef.current = 0;
      savedVersionRef.current = 0;
      setSaveState("saved");
      if (
        data.attempt.status === "in-progress" ||
        data.attempt.questions[0]?.type === "speaking"
      ) {
        setRemainingSeconds(data.attempt.remainingSeconds);
        setPhase("exam");
      } else {
        setPhase("result");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start the exam.",
      );
    } finally {
      setBusy(false);
    }
  };

  const updateAnswer = (questionId: string, value: string) => {
    if (!attempt) return;
    setAttempt({
      ...attempt,
      answers: { ...attempt.answers, [questionId]: value },
    });
    scheduleAutosave();
  };

  const toggleFlag = (questionId: string) => {
    if (!attempt) return;
    const exists = attempt.flagged.includes(questionId);
    const flagged = exists
      ? attempt.flagged.filter((id) => id !== questionId)
      : [...attempt.flagged, questionId];
    setAttempt({ ...attempt, flagged });
    scheduleAutosave();
  };

  if (phase === "loading") {
    return (
      <div className={styles.shell}>
        <div className={styles.card}>
          <p className={styles.subtitle}>
            Connecting to Dallas Center Assessment…
          </p>
        </div>
      </div>
    );
  }

  if (phase === "code") {
    return (
      <div className={styles.shell}>
        {error && (
          <div className={cx(styles, "notice", "noticeError")} role="alert">
            {error}
          </div>
        )}
        <div className={styles.codeShell}>
          <section className={styles.card} aria-labelledby="code-gate-title">
            <h1 className={styles.title} id="code-gate-title">
              Enter your exam code
            </h1>
            <form className={styles.form} onSubmit={handleUnlockCode}>
              <label className={styles.field} htmlFor="exam-access-code">
                Exam access code
                <input
                  id="exam-access-code"
                  name="code"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Code from your instructor"
                  className={cx(styles, "input", "codeInput")}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  required
                />
              </label>

              <label className={styles.field} htmlFor="exam-student-name">
                Full name
                <input
                  id="exam-student-name"
                  name="studentName"
                  type="text"
                  autoComplete="off"
                  placeholder="Your full name"
                  className={styles.input}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  minLength={2}
                  maxLength={100}
                  required
                />
              </label>

              <div className={styles.actionsRow}>
                <button
                  className={styles.primaryBtn}
                  type="submit"
                  disabled={busy}
                >
                  {busy ? "Verifying…" : "Continue to exams"}
                </button>
                {status?.canEditExams && (
                  <Link className={styles.ghostBtn} href="/test/admin">
                    Edit exams
                  </Link>
                )}
                {status?.isTeacher && (
                  <Link className={styles.secondaryBtn} href="/test/dashboard">
                    Testing dashboard
                  </Link>
                )}
              </div>
            </form>
          </section>
        </div>
      </div>
    );
  }

  if (phase === "catalog" && status) {
    return (
      <div className={cx(styles, "shell", "catalog")}>
        <div className={styles.headingRow}>
          <div>
            <h1 className={styles.title}>Choose your exam</h1>
            <p className={styles.examDesc}>{status.studentName}</p>
          </div>
          <div className={styles.actionsRow}>
            {status.canEditExams && (
              <Link className={styles.ghostBtn} href="/test/admin">
                Edit exams
              </Link>
            )}
            {status.isTeacher && (
              <Link className={styles.ghostBtn} href="/test/dashboard">
                Testing dashboard
              </Link>
            )}
            <button
              className={styles.secondaryBtn}
              type="button"
              onClick={handleResetCodeSession}
              disabled={busy}
            >
              Switch student
            </button>
          </div>
        </div>
        {error && (
          <p className={cx(styles, "notice", "noticeError")} role="alert">
            {error}
          </p>
        )}
        <section aria-label="Available exams">
          {status.exams.map((exam) => (
            <article
              key={exam.id}
              className={styles.examRow}
              aria-label={exam.title}
            >
              <div>
                <h2 className={styles.examTitle}>{exam.title}</h2>
                <p className={styles.examDesc}>
                  {exam.durationMinutes} min · {exam.questionCount}{" "}
                  {exam.questionCount === 1 ? "question" : "questions"}
                </p>
                {!exam.available && (
                  <p className={styles.examDesc}>
                    {exam.unavailableReason ?? "Currently unavailable"}
                  </p>
                )}
              </div>
              <div className={styles.actionsRow}>
                <button
                  className={styles.primaryBtn}
                  disabled={busy || (!exam.available && !exam.activeAttemptId)}
                  onClick={() => openExam(exam, false)}
                >
                  {exam.section === "Speaking"
                    ? "Open pictures"
                    : exam.activeAttemptStatus === "in-progress"
                      ? "Resume exam"
                      : exam.activeAttemptStatus
                        ? "View result"
                        : "Start exam"}
                </button>
                {status.isTeacher && (
                  <button
                    className={styles.ghostBtn}
                    disabled={busy}
                    onClick={() => openExam(exam, true)}
                  >
                    {exam.previewAttemptId
                      ? "Resume preview"
                      : "Ungraded preview"}
                  </button>
                )}
              </div>
            </article>
          ))}
          {!status.exams.length && (
            <p className={styles.examDesc}>No exams are available yet.</p>
          )}
        </section>
        {status.exams.length > 0 && (
          <p className={styles.catalogNote}>
            Keep the exam tab open and visible. Your teacher can see when you
            leave or return. Switching tabs or minimizing the window shows a
            warning when you return. With the exam extension, your teacher can
            also see the tab title and website you open.
          </p>
        )}
      </div>
    );
  }

  if (phase === "exam" && attempt && currentQuestion?.type === "speaking") {
    return (
      <>
        <SpeakingScreen
          key={attempt.id}
          attempt={attempt}
          canStartTimer={status?.isTeacher === true}
          onReturn={() => {
            setPhase("catalog");
            setAttempt(null);
            void loadStatus().catch((err) =>
              setError(
                err instanceof Error ? err.message : "Could not refresh exams.",
              ),
            );
          }}
        />
        <ExamAttentionWarning
          key={`attention-${attempt.id}`}
          attemptId={activeStudentAttempt}
          onShown={warningShown}
        />
      </>
    );
  }

  if (phase === "exam" && attempt && currentQuestion) {
    const answeredCount = attempt.questions.filter((q) =>
      String(attempt.answers[q.id] ?? "").trim(),
    ).length;
    const isFlagged = attempt.flagged.includes(currentQuestion.id);
    const currentValue = attempt.answers[currentQuestion.id] ?? "";
    const readingPage = attempt.readingPages?.find(
      (page) => page.id === currentQuestion.reading?.pageId,
    );
    const questionGroups = attempt.readingPages?.map((page) => ({
      id: page.id,
      label: `Set ${page.set} · Part ${page.part}`,
      questions: attempt.questions.filter(
        (question) => question.reading?.pageId === page.id,
      ),
    })) ?? [{ id: "all", label: "", questions: attempt.questions }];
    const questionImages = (currentQuestion.assetIds ?? [])
      .map((id) => attempt.assets.find((a) => a.id === id || a.filename === id))
      .filter((a): a is ExamAsset =>
        Boolean(
          a && (a.kind === "image" || a.contentType?.startsWith("image/")),
        ),
      );

    return (
      <div
        className={cx(
          styles,
          "shell",
          "shellExam",
          (readingPage || currentQuestion.listening) && "readingShell",
        )}
      >
        <ExamAttentionWarning
          key={attempt.id}
          attemptId={activeStudentAttempt}
          onShown={warningShown}
        />
        {isPreview && (
          <div className={styles.notice}>
            Teacher preview · Excluded from student results
          </div>
        )}
        {error && (
          <div className={cx(styles, "notice", "noticeError")} role="alert">
            {error}
          </div>
        )}

        {!isPreview && (
          <div className={styles.monitoringRow}>
            <p className={styles.monitorStatus} role="status">
              {activityConnection === "connected"
                ? "Live status connected"
                : activityConnection === "reconnecting"
                  ? "Reconnecting live status…"
                  : "Connecting live status…"}
            </p>
            {tabConnection.connection === "connected" && (
              <p className={styles.monitorStatus} role="status">
                Tab details shared with your teacher ·{" "}
                <button
                  className={styles.monitorLink}
                  type="button"
                  onClick={tabConnection.stopSharing}
                >
                  Stop sharing tab details
                </button>
              </p>
            )}
            {tabConnection.connection === "declined" && (
              <button
                className={styles.monitorLink}
                type="button"
                onClick={tabConnection.reviewSharing}
              >
                Review optional tab sharing
              </button>
            )}
          </div>
        )}
        {!isPreview && tabConnection.connection === "permission" && (
          <section className={styles.notice} aria-label="Optional tab sharing">
            <p>
              Your exam helper can share the title and website of the tab you
              use, plus the time you switch, with your teacher during this exam.
              Sharing stops when you finish or leave the exam. You can stop
              sharing at any time.
            </p>
            <p>
              <Link
                className={styles.monitorLink}
                href="/test/extension/privacy"
                target="_blank"
              >
                Read the privacy details
              </Link>
            </p>
            <div className={styles.actionsRow}>
              <button
                className={styles.primaryBtn}
                type="button"
                onClick={tabConnection.allowSharing}
              >
                Share tab details with my teacher
              </button>
              <button
                className={styles.secondaryBtn}
                type="button"
                onClick={tabConnection.stopSharing}
              >
                Continue without tab details
              </button>
            </div>
          </section>
        )}
        <div className={styles.examTopbar}>
          <div>
            <h1 className={styles.examTitle}>{attempt.title}</h1>
            <p className={styles.examDesc}>
              {attempt.studentName} ·{" "}
              <span role="status" aria-live="polite">
                {saveState === "saving"
                  ? "Saving changes…"
                  : saveState === "error"
                    ? "Save failed — click Retry or keep working"
                    : "All answers saved"}
              </span>
            </p>
          </div>
          <div className={styles.actionsRow}>
            {saveState === "error" && (
              <button
                className={styles.secondaryBtn}
                type="button"
                onClick={() => saveAnswers()}
              >
                Retry save
              </button>
            )}
            <div
              className={cx(
                styles,
                "timerPill",
                remainingSeconds <= 120 && "timerWarning",
              )}
              role="timer"
              aria-label="Time remaining"
            >
              <Clock size={16} aria-hidden="true" />
              <span>{formatTime(remainingSeconds)}</span>
            </div>
          </div>
        </div>

        <div className={styles.examLayout}>
          <aside
            className={cx(styles, "card", readingPage && "readingNavigation")}
            aria-label="Question navigation"
          >
            <h2 className={cx(styles, "examTitle", "text-[1.05rem]!")}>
              Questions
            </h2>
            <p className={cx(styles, "examDesc", "text-[0.85rem]!")}>
              {answeredCount} of {attempt.questions.length} answered
            </p>
            <div className={styles.questionGroups}>
              {questionGroups.map((group) => (
                <div key={group.id} className={styles.questionGroup}>
                  {group.label && (
                    <h3 className={styles.questionGroupTitle}>{group.label}</h3>
                  )}
                  <div className={styles.questionGrid}>
                    {group.questions.map((item) => {
                      const idx = attempt.questions.indexOf(item);
                      const hasAnswer = Boolean(
                        String(attempt.answers[item.id] ?? "").trim(),
                      );
                      const flagged = attempt.flagged.includes(item.id);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setQuestionIndex(idx)}
                          aria-label={`${group.label ? `${group.label}, ` : ""}Question ${idx + 1}`}
                          aria-current={
                            idx === questionIndex ? "step" : undefined
                          }
                          className={cx(
                            styles,
                            "qIndexBtn",
                            hasAnswer && "qIndexAnswered",
                            idx === questionIndex && "qIndexCurrent",
                            flagged && "qIndexFlagged",
                          )}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <button
              className={cx(styles, "primaryBtn", "w-full mt-2")}
              type="button"
              onClick={() => setShowSubmitDialog(true)}
            >
              Review and submit
            </button>
          </aside>

          <section
            className={cx(
              styles,
              "card",
              (readingPage || currentQuestion.listening) && "readingPaperCard",
            )}
            aria-labelledby="question-prompt"
          >
            <div className={cx(styles, "headingRow", "mb-3!")}>
              <span className={styles.badge}>
                {readingPage ? `Set ${readingPage.set} · ` : ""}Question{" "}
                {questionIndex + 1} of {attempt.questions.length}
                {currentQuestion.part ? ` · Part ${currentQuestion.part}` : ""}
              </span>
              <button
                className={styles.secondaryBtn}
                type="button"
                aria-pressed={isFlagged}
                onClick={() => toggleFlag(currentQuestion.id)}
              >
                <Flag size={15} aria-hidden="true" />
                {isFlagged ? "Flagged for review" : "Flag for review"}
              </button>
            </div>

            {readingPage ? (
              <ReadingPaper
                page={readingPage}
                questions={attempt.questions}
                answers={attempt.answers}
                currentQuestionId={currentQuestion.id}
                onAnswer={updateAnswer}
                onSelect={(id) =>
                  setQuestionIndex(
                    attempt.questions.findIndex(
                      (question) => question.id === id,
                    ),
                  )
                }
              />
            ) : currentQuestion.listening ? (
              <ListeningPaper
                questions={attempt.questions}
                currentQuestion={currentQuestion}
                answers={attempt.answers}
                onAnswer={updateAnswer}
                onSelect={(id) =>
                  setQuestionIndex(
                    attempt.questions.findIndex(
                      (question) => question.id === id,
                    ),
                  )
                }
              />
            ) : (
              <>
                {currentQuestion.writingNotes ? (
                  <WritingPaper question={currentQuestion} />
                ) : (
                  <>
                    {currentQuestion.instruction && (
                      <p className={cx(styles, "examDesc", "mb-3!")}>
                        {currentQuestion.instruction}
                      </p>
                    )}

                    <h2 className={styles.examTitle} id="question-prompt">
                      {currentQuestion.prompt}
                    </h2>
                  </>
                )}

                <div
                  className={cx(
                    styles,
                    "questionWorkspace",
                    questionImages.length > 0 && "questionWorkspaceHasMedia",
                  )}
                >
                  {questionImages.length > 0 && (
                    <div className={styles.paperMedia}>
                      {questionImages.map((img) => (
                        <figure key={img.id} className={styles.paperFigure}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.url} alt={img.label} />
                          <div className="mt-[0.45rem]">
                            <button
                              type="button"
                              className={styles.ghostBtn}
                              onClick={() => setZoomedAsset(img)}
                            >
                              Enlarge test page
                            </button>
                          </div>
                        </figure>
                      ))}
                    </div>
                  )}

                  <div>
                    {currentQuestion.type === "single" && (
                      <fieldset className={styles.optionList}>
                        <legend className="sr-only">Choose one answer</legend>
                        {(currentQuestion.options ?? []).map((opt) => (
                          <label key={opt.id} className={styles.optionLabel}>
                            <input
                              type="radio"
                              name={`q-${currentQuestion.id}`}
                              value={opt.id}
                              checked={currentValue === opt.id}
                              onChange={(e) =>
                                updateAnswer(currentQuestion.id, e.target.value)
                              }
                            />
                            <span>{opt.label}</span>
                          </label>
                        ))}
                      </fieldset>
                    )}

                    {currentQuestion.type === "text" && (
                      <label className={styles.field}>
                        Your answer
                        <input
                          type="text"
                          className={styles.input}
                          value={currentValue}
                          maxLength={currentQuestion.maxLength ?? 1000}
                          placeholder={
                            currentQuestion.placeholder ?? "Type your answer"
                          }
                          autoComplete="off"
                          spellCheck={false}
                          onChange={(e) =>
                            updateAnswer(currentQuestion.id, e.target.value)
                          }
                        />
                      </label>
                    )}

                    {currentQuestion.type === "long-text" && (
                      <div>
                        <label className={styles.field}>
                          Your answer
                          <textarea
                            className={styles.textarea}
                            value={currentValue}
                            maxLength={currentQuestion.maxLength ?? 10000}
                            placeholder={
                              currentQuestion.placeholder ??
                              "Write your answer here…"
                            }
                            spellCheck={false}
                            onChange={(e) =>
                              updateAnswer(currentQuestion.id, e.target.value)
                            }
                          />
                        </label>
                        <p
                          className={cx(
                            styles,
                            "examDesc",
                            "mt-2 text-[0.85rem]!",
                          )}
                          role="status"
                        >
                          {countWords(currentValue)} words
                          {currentQuestion.minWords && currentQuestion.maxWords
                            ? ` · Target ${currentQuestion.minWords}–${currentQuestion.maxWords} words`
                            : currentQuestion.minWords
                              ? ` · Minimum ${currentQuestion.minWords} words`
                              : ""}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className={cx(styles, "headingRow", "mt-6 mb-0!")}>
              <span className={styles.badge}>
                {currentQuestion.points}{" "}
                {currentQuestion.points === 1 ? "point" : "points"}
              </span>
              <div className={styles.actionsRow}>
                <button
                  className={styles.secondaryBtn}
                  type="button"
                  disabled={questionIndex === 0}
                  onClick={() => setQuestionIndex((i) => Math.max(0, i - 1))}
                >
                  Previous
                </button>
                {questionIndex < attempt.questions.length - 1 ? (
                  <button
                    className={styles.primaryBtn}
                    type="button"
                    onClick={() =>
                      setQuestionIndex((i) =>
                        Math.min(attempt.questions.length - 1, i + 1),
                      )
                    }
                  >
                    Next question
                  </button>
                ) : (
                  <button
                    className={styles.primaryBtn}
                    type="button"
                    onClick={() => setShowSubmitDialog(true)}
                  >
                    Review answers
                  </button>
                )}
              </div>
            </div>
          </section>
        </div>

        <aside
          className={styles.audioDock}
          hidden={!currentAudioAsset}
          aria-label="Listening recording"
        >
          <div className={styles.audioDockInner}>
            <div className="flex items-center gap-[0.65rem]">
              <Volume2 size={20} aria-hidden="true" />
              <div>
                <strong>{currentAudioAsset?.label ?? "Listening audio"}</strong>
                <p className={cx(styles, "examDesc", "text-[0.82rem]!")}>
                  Playback continues as you move across questions in this part.
                </p>
              </div>
            </div>
            <audio ref={audioElRef} controls preload="metadata" />
          </div>
        </aside>

        {zoomedAsset && (
          <div
            className={styles.modalBackdrop}
            role="dialog"
            aria-modal="true"
            aria-label={zoomedAsset.label}
          >
            <div className={cx(styles, "modalCard", "modalCardWide")}>
              <div className={styles.headingRow}>
                <h2 className={styles.examTitle}>{zoomedAsset.label}</h2>
                <button
                  className={styles.secondaryBtn}
                  type="button"
                  onClick={() => setZoomedAsset(null)}
                >
                  Close page
                </button>
              </div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={zoomedAsset.url}
                alt={zoomedAsset.label}
                className="w-full h-auto"
              />
            </div>
          </div>
        )}

        {showSubmitDialog && (
          <div
            className={styles.modalBackdrop}
            role="dialog"
            aria-modal="true"
            aria-labelledby="submit-dialog-title"
          >
            <div className={styles.modalCard}>
              <h2 className={styles.examTitle} id="submit-dialog-title">
                Submit your exam?
              </h2>
              <p className={styles.subtitle}>
                You answered {answeredCount} of {attempt.questions.length}{" "}
                questions.
                {attempt.flagged.length > 0
                  ? ` You flagged ${attempt.flagged.length} question(s) for review.`
                  : ""}
              </p>
              {answeredCount < attempt.questions.length && (
                <div className={cx(styles, "notice", "mt-4!")}>
                  <AlertTriangle
                    size={16}
                    aria-hidden="true"
                    className="inline mr-[0.4rem]"
                  />
                  Some questions are still unanswered. Once submitted, your
                  answers are locked.
                </div>
              )}
              <div className={cx(styles, "actionsRow", "mt-5 justify-end")}>
                <button
                  className={styles.secondaryBtn}
                  type="button"
                  onClick={() => setShowSubmitDialog(false)}
                >
                  Keep working
                </button>
                <button
                  className={styles.primaryBtn}
                  type="button"
                  disabled={busy}
                  onClick={handleSubmitExam}
                >
                  {busy ? "Submitting…" : "Confirm submit"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (phase === "result" && attempt) {
    const activeResult = result ?? attempt.result;
    const answeredCount = attempt.questions.filter((q) =>
      String(attempt.answers[q.id] ?? "").trim(),
    ).length;
    return (
      <div className={styles.shell}>
        <section className={cx(styles, "card", "max-w-[680px] my-0 mx-auto")}>
          <span className={styles.eyebrow}>
            <CheckCircle2 size={15} aria-hidden="true" />
            {isPreview
              ? "PREVIEW COMPLETE"
              : attempt.status === "expired"
                ? "TIME EXPIRED"
                : "SUBMITTED"}
          </span>
          <h1 className={styles.title}>
            {isPreview
              ? "Preview complete"
              : attempt.status === "expired"
                ? "Time is up. Your work is submitted."
                : "Your exam is submitted"}
          </h1>
          <p className={styles.subtitle}>
            {isPreview
              ? "This preview is ungraded and excluded from student coursework."
              : "Your answers are saved for your instructor to review."}
          </p>

          <div className="mt-5">
            <h2 className={styles.examTitle}>{attempt.title}</h2>
            {activeResult && activeResult.status !== "needs-review" ? (
              <div className="mt-3">
                <p className="text-[2rem] font-extrabold">
                  {activeResult.earnedPoints} / {activeResult.totalPoints}
                </p>
                <p className={styles.examDesc}>
                  {activeResult.automaticPercentage !== null
                    ? `Score: ${activeResult.percentage ?? activeResult.automaticPercentage}%`
                    : "Automatically marked"}
                </p>
              </div>
            ) : (
              <div
                className={cx(styles, "notice", "noticeInfo", "mt-[0.9rem]!")}
              >
                This task is awaiting teacher review. Your mark will appear
                after your instructor grades it.
              </div>
            )}

            <dl className={styles.summaryDl}>
              <dt>Student</dt>
              <dd>{attempt.studentName}</dd>
              <dt>Questions answered</dt>
              <dd>
                {answeredCount} of {attempt.questions.length}
              </dd>
              <dt>Submitted</dt>
              <dd>{formatDate(attempt.submittedAt)}</dd>
            </dl>

            <div className={cx(styles, "actionsRow", "mt-5")}>
              <button
                className={styles.primaryBtn}
                type="button"
                onClick={async () => {
                  await loadStatus();
                  setAttempt(null);
                  setPhase("catalog");
                }}
              >
                Back to papers
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return null;
}

export default function TestPage() {
  return (
    <PageShell>
      <AccessGate>
        <TestWorkspace />
      </AccessGate>
    </PageShell>
  );
}
