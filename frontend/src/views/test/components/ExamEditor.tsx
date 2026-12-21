"use client";

import { apiFetch } from "@/graphql/client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ServerExam, ServerQuestion } from "@/graphql/exam-editor.types";
import { cx } from "@/styles/cx";
import type { ExamSummary } from "@/views/test/types";
import styles from "@/views/style/test.module.css";

type Edition = { exam: ServerExam; revision: number };
type EditionResponse = Edition & { error?: { message?: string } };

export function ExamEditor() {
  const [papers, setPapers] = useState<ExamSummary[]>([]);
  const [edition, setEdition] = useState<Edition | null>(null);
  const [paperId, setPaperId] = useState("");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    apiFetch("/api/test/status", {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not load the exam list.");
        const data = (await response.json()) as { exams: ExamSummary[] };
        setPapers(data.exams);
        setBusy(Boolean(data.exams.length));
        setPaperId(data.exams[0]?.id ?? "");
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (!paperId) return;
    const controller = new AbortController();
    apiFetch(`/api/test/admin/exams/${encodeURIComponent(paperId)}`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        const data = (await response.json()) as EditionResponse;
        if (!response.ok)
          throw new Error(data.error?.message ?? "Could not open this paper.");
        setEdition(data as Edition);
        setQuestionIndex(0);
        setDirty(false);
        setMessage("");
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [paperId]);

  useEffect(() => {
    function warn(event: BeforeUnloadEvent) {
      if (dirty) {
        event.preventDefault();
        event.returnValue = "";
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function updateExam(fields: Partial<ServerExam>) {
    setEdition(
      (current) =>
        current && { ...current, exam: { ...current.exam, ...fields } },
    );
    setDirty(true);
    setMessage("");
  }

  function updateQuestion(fields: Partial<ServerQuestion>) {
    if (!edition) return;
    updateExam({
      questions: edition.exam.questions.map((q, index) =>
        index === questionIndex ? { ...q, ...fields } : q,
      ),
    });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (!edition) return;
    setBusy(true);
    setError("");
    setMessage("");
    const exam = {
      ...edition.exam,
      questions: edition.exam.questions.map((q) => ({
        ...q,
        ...(q.acceptedAnswers
          ? {
              acceptedAnswers: q.acceptedAnswers
                .map((a) => a.trim())
                .filter(Boolean),
            }
          : {}),
      })),
    };
    try {
      const response = await apiFetch(
        `/api/test/admin/exams/${encodeURIComponent(paperId)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ revision: edition.revision, exam }),
        },
      );
      const data = (await response.json()) as EditionResponse;
      if (!response.ok)
        throw new Error(data.error?.message ?? "Could not save this paper.");
      setEdition(data as Edition);
      setDirty(false);
      setPapers((current) =>
        current.map((paper) =>
          paper.id === paperId ? { ...paper, title: data.exam.title } : paper,
        ),
      );
      setMessage("Paper saved. Changes apply to new attempts.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save this paper.",
      );
    } finally {
      setBusy(false);
    }
  }

  const exam = edition?.exam.id === paperId ? edition.exam : undefined;
  const question = exam?.questions[questionIndex];
  const assets =
    exam?.assets.filter((asset) => question?.assetIds?.includes(asset.id)) ??
    [];

  return (
    <div className={styles.shell}>
      <div className={styles.headingRow}>
        <h1 className={styles.title}>Edit exams</h1>
        <div className={styles.actionsRow}>
          <Link
            className={styles.secondaryBtn}
            href="/test/dashboard"
            onClick={(event) => {
              if (dirty && !window.confirm("Discard your unsaved changes?"))
                event.preventDefault();
            }}
          >
            Testing dashboard
          </Link>
          <Link
            className={styles.ghostBtn}
            href="/test"
            onClick={(event) => {
              if (dirty && !window.confirm("Discard your unsaved changes?"))
                event.preventDefault();
            }}
          >
            Back to exams
          </Link>
        </div>
      </div>
      <label className={styles.field}>
        Paper
        <select
          className={styles.select}
          aria-label="Paper"
          value={paperId}
          disabled={busy}
          onChange={(event) => {
            if (dirty && !window.confirm("Discard your unsaved changes?"))
              return;
            setBusy(true);
            setError("");
            setPaperId(event.target.value);
          }}
        >
          {!papers.length && <option value="">Loading papers…</option>}
          {papers.map((paper) => (
            <option key={paper.id} value={paper.id}>
              {paper.title}
            </option>
          ))}
        </select>
      </label>
      {error && (
        <p className={cx(styles, "notice", "noticeError")} role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className={cx(styles, "notice", "noticeSuccess")} role="status">
          {message}
        </p>
      )}
      {exam && question && (
        <form onSubmit={save} className={styles.editorForm}>
          <fieldset disabled={busy}>
            <div className={styles.editorSettings}>
              <label className={styles.field}>
                Paper title
                <input
                  className={styles.input}
                  value={exam.title}
                  maxLength={150}
                  required
                  onChange={(event) =>
                    updateExam({ title: event.target.value })
                  }
                />
              </label>
              <label className={styles.field}>
                Time limit in minutes
                <input
                  className={styles.input}
                  type="number"
                  min={1}
                  max={240}
                  required
                  value={exam.durationMinutes}
                  disabled={exam.section === "Speaking"}
                  onChange={(event) =>
                    updateExam({ durationMinutes: Number(event.target.value) })
                  }
                />
              </label>
            </div>
            <div className={styles.editorLayout}>
              <section
                aria-label="Question editor"
                className={styles.editorQuestion}
              >
                <div className={styles.headingRow}>
                  <h2 className={styles.examTitle}>
                    Question {questionIndex + 1} of {exam.questions.length}
                  </h2>
                  <div className={styles.actionsRow}>
                    <button
                      className={styles.secondaryBtn}
                      type="button"
                      disabled={questionIndex === 0}
                      onClick={() => setQuestionIndex((index) => index - 1)}
                    >
                      Previous
                    </button>
                    <button
                      className={styles.secondaryBtn}
                      type="button"
                      disabled={questionIndex === exam.questions.length - 1}
                      onClick={() => setQuestionIndex((index) => index + 1)}
                    >
                      Next
                    </button>
                  </div>
                </div>
                <nav
                  className={styles.questionGrid}
                  aria-label="Browse questions"
                >
                  {exam.questions.map((q, index) => (
                    <button
                      key={q.id}
                      type="button"
                      className={cx(
                        styles,
                        "qIndexBtn",
                        index === questionIndex && "qIndexCurrent",
                      )}
                      aria-label={`Question ${index + 1}`}
                      aria-current={
                        index === questionIndex ? "step" : undefined
                      }
                      onClick={() => setQuestionIndex(index)}
                    >
                      {index + 1}
                    </button>
                  ))}
                </nav>
                <label className={styles.field}>
                  Question
                  <textarea
                    className={styles.textarea}
                    aria-label="Question"
                    value={question.prompt}
                    maxLength={4000}
                    required
                    onChange={(event) =>
                      updateQuestion({ prompt: event.target.value })
                    }
                  />
                </label>
                {question.reading && (
                  <>
                    <label className={styles.field}>
                      Word given
                      <input
                        className={styles.input}
                        value={question.reading.keyword}
                        maxLength={60}
                        required
                        onChange={(event) =>
                          updateQuestion({
                            reading: {
                              ...question.reading!,
                              keyword: event.target.value,
                            },
                          })
                        }
                      />
                    </label>
                    {question.reading.sentence !== undefined && (
                      <label className={styles.field}>
                        Second sentence · Keep the {"{{gap}}"} marker
                        <textarea
                          className={styles.textarea}
                          value={question.reading.sentence}
                          maxLength={4000}
                          required
                          onChange={(event) =>
                            updateQuestion({
                              reading: {
                                ...question.reading!,
                                sentence: event.target.value,
                              },
                            })
                          }
                        />
                      </label>
                    )}
                    {question.part === 3 && (
                      <p className={styles.examDesc}>
                        Keep the {"{{gap}}"} marker in the question. It becomes
                        the answer field on the Reading page.
                      </p>
                    )}
                  </>
                )}
                <label className={styles.field}>
                  Instructions
                  <textarea
                    className={styles.textarea}
                    aria-label="Instructions"
                    value={question.instruction ?? ""}
                    maxLength={8000}
                    disabled={Boolean(
                      question.listening && question.listening.number !== 1,
                    )}
                    onChange={(event) =>
                      updateQuestion({ instruction: event.target.value })
                    }
                  />
                </label>
                {question.type !== "speaking" && (
                  <label className={styles.field}>
                    Points
                    <input
                      className={styles.input}
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={question.points}
                      onChange={(event) =>
                        updateQuestion({ points: Number(event.target.value) })
                      }
                    />
                  </label>
                )}
                {question.type === "speaking" ? null : question.manualReview ? (
                  <p className={styles.examDesc}>
                    This response is marked by a teacher.
                  </p>
                ) : question.type === "single" ? (
                  <fieldset className={styles.editorAnswers}>
                    <legend>Answer choices · Select the correct answer</legend>
                    {question.listening && question.listening.number !== 1 && (
                      <p className={styles.examDesc}>
                        The instructions and choices are shared. Edit their
                        wording under Speaker 1.
                      </p>
                    )}
                    {question.options?.map((option, index) => (
                      <div key={option.id} className={styles.editorOption}>
                        <label>
                          <input
                            type="radio"
                            name="correct-answer"
                            checked={question.correctAnswer === option.id}
                            onChange={() =>
                              updateQuestion({ correctAnswer: option.id })
                            }
                            required
                          />
                          <span className={styles.srOnly}>Correct answer </span>
                          {index + 1}
                        </label>
                        <input
                          className={styles.input}
                          aria-label={`Answer choice ${index + 1}`}
                          maxLength={1000}
                          disabled={Boolean(
                            question.listening &&
                            question.listening.number !== 1,
                          )}
                          required
                          value={option.label}
                          onChange={(event) =>
                            updateQuestion({
                              options: question.options!.map((item) =>
                                item.id === option.id
                                  ? { ...item, label: event.target.value }
                                  : item,
                              ),
                            })
                          }
                        />
                      </div>
                    ))}
                  </fieldset>
                ) : (
                  <label className={styles.field}>
                    Accepted answers · One per line
                    <textarea
                      className={styles.textarea}
                      aria-label="Accepted answers · One per line"
                      value={(
                        question.acceptedAnswers ?? [
                          question.correctAnswer ?? "",
                        ]
                      ).join("\n")}
                      required
                      onChange={(event) =>
                        updateQuestion({
                          acceptedAnswers: event.target.value.split("\n"),
                        })
                      }
                    />
                  </label>
                )}
              </section>
              {assets.length > 0 && (
                <aside
                  className={styles.editorSources}
                  aria-label="Source pages and audio"
                >
                  <h2 className={styles.examTitle}>Source material</h2>
                  {assets.map((asset) => {
                    const url = `/api/test/admin/exams/${encodeURIComponent(paperId)}/assets/${encodeURIComponent(asset.id)}`;
                    return (
                      <figure key={asset.id}>
                        <figcaption className={styles.examDesc}>
                          {asset.label}
                        </figcaption>
                        {asset.kind === "audio" ? (
                          <audio
                            controls
                            preload="none"
                            src={url}
                            aria-label={asset.label}
                          />
                        ) : (
                          <a
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Open ${asset.label} at full size`}
                          >
                            {/* The protected source images require the administrator session cookie. */}
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={url} alt={asset.label} />
                          </a>
                        )}
                      </figure>
                    );
                  })}
                </aside>
              )}
            </div>
            <div className={styles.editorSave}>
              <button
                className={styles.primaryBtn}
                type="submit"
                disabled={!dirty || busy}
              >
                {busy ? "Saving…" : "Save paper"}
              </button>
              <span className={styles.examDesc}>
                {dirty ? "Unsaved changes" : "Changes apply to new attempts"}
              </span>
            </div>
          </fieldset>
        </form>
      )}
      {busy && !exam && (
        <p className={styles.subtitle} role="status">
          Opening paper…
        </p>
      )}
    </div>
  );
}
