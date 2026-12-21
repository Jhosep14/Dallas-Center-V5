"use client";

import { apiFetch } from "@/graphql/client";

import {
  Check,
  Eye,
  ImageIcon,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Square,
  Trash2,
  X,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";
import styles from "./browser-image-review-manager.module.css";
import type {
  BrowserImageCandidate,
  BrowserImageReviewReading,
  BrowserImageReviewStatus,
} from "./browser-image-review.types";

const LEVELS: ProgressionLevel[] = [
  "A1+",
  "A2",
  "A2+",
  "B1",
  "B1+",
  "B2",
  "B2+",
];
type StatusFilter = "all" | BrowserImageReviewStatus;
type ReviewResponse = Pick<
  BrowserImageReviewReading,
  | "setId"
  | "searchQuery"
  | "status"
  | "candidates"
  | "selectedCandidate"
  | "updatedAt"
> & { warnings?: string[]; error?: string };

export function BrowserImageReviewDashboard() {
  const [readings, setReadings] = useState<BrowserImageReviewReading[]>([]);
  const [draftQueries, setDraftQueries] = useState<Record<string, string>>({});
  const [level, setLevel] = useState<ProgressionLevel | "all">("all");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [preview, setPreview] = useState<BrowserImageReviewReading | null>(
    null,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    title: string;
  } | null>(null);

  const stopBatchRef = useRef(false);

  async function loadReadings() {
    setLoading(true);
    setNotice(null);
    try {
      const response = await apiFetch("/api/browser-image-review", {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        readings?: BrowserImageReviewReading[];
        error?: string;
      };
      if (!response.ok)
        throw new Error(
          payload.error ?? "Could not load Browser image reviews.",
        );
      const next = payload.readings ?? [];
      setReadings(next);
      setDraftQueries(
        Object.fromEntries(
          next.map((reading) => [reading.setId, reading.searchQuery]),
        ),
      );
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not load Browser image reviews.",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void Promise.resolve().then(loadReadings);
  }, []);

  useEffect(() => {
    if (!preview) return;
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setPreview(null);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [preview]);

  const counts = useMemo(
    () =>
      readings.reduce(
        (summary, reading) => {
          summary[reading.status] += 1;
          return summary;
        },
        { pending: 0, approved: 0, discarded: 0 },
      ),
    [readings],
  );

  const visibleReadings = useMemo(
    () =>
      readings.filter((reading) => {
        if (level !== "all" && reading.level !== level) return false;
        if (status !== "all" && reading.status !== status) return false;
        const needle = query.trim().toLocaleLowerCase();
        return (
          !needle ||
          `${reading.title} ${reading.format} ${reading.setId} ${reading.searchQuery}`
            .toLocaleLowerCase()
            .includes(needle)
        );
      }),
    [level, query, readings, status],
  );

  const pendingWithoutCandidates = useMemo(() => {
    return visibleReadings.filter(
      (reading) =>
        reading.status === "pending" && reading.candidates.length === 0,
    );
  }, [visibleReadings]);

  function updateReading(setId: string, review: ReviewResponse) {
    setReadings((current) =>
      current.map((reading) =>
        reading.setId === setId ? { ...reading, ...review } : reading,
      ),
    );
    setDraftQueries((current) => ({ ...current, [setId]: review.searchQuery }));
    setPreview((current) =>
      current?.setId === setId ? { ...current, ...review } : current,
    );
  }

  async function fetchCandidates(reading: BrowserImageReviewReading) {
    const searchQuery = (draftQueries[reading.setId] ?? "").trim();
    if (!searchQuery) {
      setNotice({
        tone: "error",
        text: `Add a search phrase for “${reading.title}”.`,
      });
      return;
    }
    setBusy(reading.setId);
    setNotice(null);
    try {
      const response = await apiFetch("/api/browser-image-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setId: reading.setId, query: searchQuery }),
      });
      const payload = (await response.json()) as ReviewResponse;
      if (!response.ok)
        throw new Error(payload.error ?? "Image search failed.");
      updateReading(reading.setId, payload);
      const warning = payload.warnings?.length
        ? ` ${payload.warnings.join(" ")}`
        : "";
      setNotice({
        tone: "success",
        text: `Three image options fetched for “${reading.title}”.${warning}`,
      });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Image search failed.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function fetchAllPending() {
    if (batchProgress || pendingWithoutCandidates.length === 0) return;
    stopBatchRef.current = false;
    const targets = [...pendingWithoutCandidates];
    const total = targets.length;
    let successful = 0;
    setNotice(null);

    for (let index = 0; index < total; index += 1) {
      if (stopBatchRef.current) break;
      const target = targets[index];
      setBatchProgress({ current: index + 1, total, title: target.title });
      setBusy(target.setId);

      try {
        const searchQuery = (
          draftQueries[target.setId] ?? target.searchQuery
        ).trim();
        const response = await apiFetch("/api/browser-image-review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ setId: target.setId, query: searchQuery }),
        });
        const payload = (await response.json()) as ReviewResponse;
        if (response.ok && payload.candidates?.length) {
          updateReading(target.setId, payload);
          successful += 1;
        }
      } catch (err) {
        console.error(`Batch fetch failed for ${target.title}:`, err);
      }

      await new Promise((resolve) => setTimeout(resolve, 250));
    }

    setBusy(null);
    setBatchProgress(null);
    if (stopBatchRef.current) {
      setNotice({
        tone: "error",
        text: `Batch fetching stopped. Fetched options for ${successful} of ${total} readings.`,
      });
    } else {
      setNotice({
        tone: "success",
        text: `Finished fetching image candidates for ${successful} readings.`,
      });
    }
  }

  function stopBatch() {
    stopBatchRef.current = true;
  }

  async function reviewCandidate(
    reading: BrowserImageReviewReading,
    action: "approve" | "discard",
    candidate?: BrowserImageCandidate,
  ) {
    setBusy(reading.setId);
    setNotice(null);
    try {
      const response = await apiFetch("/api/browser-image-review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ setId: reading.setId, action, candidate }),
      });
      const payload = (await response.json()) as ReviewResponse;
      if (!response.ok)
        throw new Error(payload.error ?? "Image review failed.");
      updateReading(reading.setId, payload);
      setNotice({
        tone: "success",
        text:
          action === "approve"
            ? `Approved the ${candidate?.provider ?? "selected"} image for “${reading.title}”.`
            : `Discarded all image options for “${reading.title}”.`,
      });
    } catch (error) {
      setNotice({
        tone: "error",
        text: error instanceof Error ? error.message : "Image review failed.",
      });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      className={styles.manager}
      aria-labelledby="browser-image-review-title"
    >
      <header className={styles.heading}>
        <div>
          <span>BROWSER · IMAGE REVIEW</span>
          <h2 id="browser-image-review-title">Reading image desk</h2>
          <p>
            Search Unsplash and Pexels, compare three options, then approve one
            image for each reading.
          </p>
        </div>
        <div className={styles.headerActions}>
          {batchProgress ? (
            <button
              className={styles.stopButton}
              onClick={stopBatch}
              type="button"
            >
              <Square size={13} fill="currentColor" /> Stop fetching (
              {batchProgress.current}/{batchProgress.total})
            </button>
          ) : (
            <button
              className={styles.batchButton}
              disabled={loading || pendingWithoutCandidates.length === 0}
              onClick={() => void fetchAllPending()}
              type="button"
            >
              <Play size={14} fill="currentColor" /> Fetch all pending (
              {pendingWithoutCandidates.length})
            </button>
          )}
          <button
            className={styles.refreshButton}
            onClick={() => void loadReadings()}
            type="button"
            disabled={Boolean(batchProgress)}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>

      {batchProgress && (
        <div className={styles.batchBanner} role="status">
          <Loader2 className={styles.spinner} size={16} />
          <span>
            Fetching options for <strong>{batchProgress.title}</strong> (
            {batchProgress.current} of {batchProgress.total})
          </span>
          <div className={styles.progressBar}>
            <div
              style={{
                width: `${Math.round((batchProgress.current / batchProgress.total) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      <div className={styles.metrics} aria-label="Review summary">
        <div>
          <span>Total readings</span>
          <strong>{readings.length}</strong>
        </div>
        <div>
          <span>Pending</span>
          <strong>{counts.pending}</strong>
        </div>
        <div>
          <span>Approved</span>
          <strong>{counts.approved}</strong>
        </div>
        <div>
          <span>Discarded</span>
          <strong>{counts.discarded}</strong>
        </div>
      </div>

      <div className={styles.filters}>
        <label>
          <span>Find a reading</span>
          <div>
            <Search size={14} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Title, format, or set ID"
            />
          </div>
        </label>
        <label>
          <span>Level</span>
          <select
            value={level}
            onChange={(event) =>
              setLevel(event.target.value as ProgressionLevel | "all")
            }
          >
            <option value="all">All levels</option>
            {LEVELS.map((item) => (
              <option value={item} key={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>Status</span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as StatusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="discarded">Discarded</option>
          </select>
        </label>
        <strong>{visibleReadings.length} shown</strong>
      </div>

      {notice && (
        <div
          className={`${styles.notice} ${notice.tone === "error" ? styles.noticeError : styles.noticeSuccess}`}
          role="status"
        >
          {notice.text}
        </div>
      )}
      {loading ? (
        <div className={styles.empty}>Loading all Browser readings…</div>
      ) : null}
      {!loading && !visibleReadings.length ? (
        <div className={styles.empty}>No readings match these filters.</div>
      ) : null}

      <div className={styles.list}>
        {visibleReadings.map((reading) => {
          const isBusy = busy === reading.setId;
          return (
            <article
              className={`${styles.card} ${styles[`status${reading.status[0].toUpperCase()}${reading.status.slice(1)}` as keyof typeof styles] ?? ""}`}
              key={reading.setId}
            >
              <header className={styles.cardHeader}>
                <div className={styles.cardTitle}>
                  <span>
                    {reading.level} · BLOCK {reading.block} ·{" "}
                    {reading.format.toUpperCase()}
                  </span>
                  <h3>{reading.title}</h3>
                  <small>
                    {reading.setId} · {reading.readingWordCount} words
                  </small>
                </div>
                <div className={styles.cardActions}>
                  <span className={styles.statusBadge}>
                    {reading.status.toUpperCase()}
                  </span>
                  <button onClick={() => setPreview(reading)} type="button">
                    <Eye size={14} /> Read text
                  </button>
                </div>
              </header>

              <div className={styles.searchRow}>
                <label>
                  <span>Image search phrase</span>
                  <input
                    value={draftQueries[reading.setId] ?? ""}
                    onChange={(event) =>
                      setDraftQueries((current) => ({
                        ...current,
                        [reading.setId]: event.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  className={styles.fetchButton}
                  disabled={isBusy || Boolean(batchProgress)}
                  onClick={() => void fetchCandidates(reading)}
                  type="button"
                >
                  <ImageIcon size={15} />{" "}
                  {isBusy ? "Working…" : "Fetch 3 options"}
                </button>
                <button
                  className={styles.discardButton}
                  disabled={
                    isBusy ||
                    !reading.candidates.length ||
                    Boolean(batchProgress)
                  }
                  onClick={() => void reviewCandidate(reading, "discard")}
                  type="button"
                >
                  <Trash2 size={14} /> Discard all
                </button>
              </div>

              <div className={styles.candidates}>
                {reading.candidates.length
                  ? reading.candidates.map((candidate, index) => {
                      const selected =
                        reading.selectedCandidate?.provider ===
                          candidate.provider &&
                        reading.selectedCandidate.id === candidate.id;
                      return (
                        <figure
                          className={`${styles.candidate} ${selected ? styles.selectedCandidate : ""}`}
                          key={`${candidate.provider}-${candidate.id}`}
                        >
                          <div className={styles.candidateImage}>
                            <Image
                              src={candidate.previewUrl}
                              alt={candidate.alt}
                              fill
                              sizes="(max-width: 800px) 90vw, 280px"
                            />
                          </div>
                          <figcaption>
                            <span>
                              OPTION {index + 1} ·{" "}
                              {candidate.provider.toUpperCase()}
                            </span>
                            <strong>
                              {candidate.creatorUrl ? (
                                <a
                                  href={candidate.creatorUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                >
                                  {candidate.creator}
                                </a>
                              ) : (
                                candidate.creator
                              )}
                            </strong>
                            <a
                              href={candidate.sourceUrl}
                              target="_blank"
                              rel="noreferrer"
                            >
                              View on{" "}
                              {candidate.provider === "unsplash"
                                ? "Unsplash"
                                : "Pexels"}
                            </a>
                          </figcaption>
                          <button
                            disabled={
                              isBusy || selected || Boolean(batchProgress)
                            }
                            onClick={() =>
                              void reviewCandidate(
                                reading,
                                "approve",
                                candidate,
                              )
                            }
                            type="button"
                          >
                            <Check size={14} />{" "}
                            {selected ? "Approved" : "Approve option"}
                          </button>
                        </figure>
                      );
                    })
                  : [1, 2, 3].map((slot) => (
                      <div className={styles.candidatePlaceholder} key={slot}>
                        <span>OPTION {slot}</span>
                        <p>
                          {reading.status === "discarded"
                            ? "Discarded"
                            : "Fetch candidates"}
                        </p>
                      </div>
                    ))}
              </div>
            </article>
          );
        })}
      </div>

      {preview && (
        <div
          className={styles.dialogBackdrop}
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreview(null);
          }}
        >
          <section
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="browser-reading-dialog-title"
          >
            <button
              className={styles.dialogClose}
              onClick={() => setPreview(null)}
              aria-label="Close reading"
              type="button"
            >
              <X size={20} />
            </button>
            <span>
              {preview.level} · BLOCK {preview.block} ·{" "}
              {preview.format.toUpperCase()}
            </span>
            <h2 id="browser-reading-dialog-title">{preview.title}</h2>
            <small>
              {preview.readingWordCount} words · Search phrase:{" "}
              {draftQueries[preview.setId] ?? preview.searchQuery}
            </small>
            <div className={styles.dialogReading}>
              {preview.readingParagraphs.map((paragraph, index) => (
                <p key={`${preview.setId}-${index}`}>{paragraph}</p>
              ))}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
