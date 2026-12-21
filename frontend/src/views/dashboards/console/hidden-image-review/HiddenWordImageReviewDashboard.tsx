"use client";
import layout from "./hidden-word-image-review.module.css";

import { apiFetch } from "@/graphql/client";

import {
  Check,
  ImageIcon,
  Loader2,
  Play,
  RefreshCw,
  Search,
  Square,
} from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";
import styles from "@/views/dashboards/console/browser-image-review/browser-image-review-manager.module.css";
import type {
  BrowserImageCandidate,
  BrowserImageReviewStatus,
} from "@/views/dashboards/console/browser-image-review/browser-image-review.types";
import type {
  HiddenWordImageReview,
  HiddenWordLegacySelection,
} from "./hidden-image-review.types";

const LEVELS: ProgressionLevel[] = [
  "A1",
  "A1+",
  "A2",
  "A2+",
  "B1",
  "B1+",
  "B2",
  "B2+",
];
type ReviewResponse = Pick<
  HiddenWordImageReview,
  | "wordKey"
  | "word"
  | "searchQuery"
  | "status"
  | "candidates"
  | "selectedCandidate"
  | "updatedAt"
> & { warnings?: string[]; error?: string };

function sameSelection(
  current: BrowserImageCandidate,
  legacy: HiddenWordLegacySelection,
) {
  return current.provider === legacy.provider && current.id === legacy.id;
}

function SelectionPreview({
  label,
  candidate,
  legacy = false,
}: {
  label: string;
  candidate: BrowserImageCandidate | HiddenWordLegacySelection;
  legacy?: boolean;
}) {
  return (
    <figure className={styles.selectionCard}>
      <div className={styles.selectionImage}>
        <Image
          src={candidate.previewUrl}
          alt={candidate.alt}
          fill
          sizes="(max-width: 800px) 90vw, 360px"
          unoptimized={legacy}
        />
      </div>
      <figcaption>
        <span>
          {label} · {candidate.provider.toUpperCase()}
        </span>
        <strong>
          {candidate.creatorUrl ? (
            <a href={candidate.creatorUrl} target="_blank" rel="noreferrer">
              {candidate.creator}
            </a>
          ) : (
            candidate.creator
          )}
        </strong>
        <small>{candidate.license}</small>
        <a href={candidate.sourceUrl} target="_blank" rel="noreferrer">
          Verify source
        </a>
      </figcaption>
    </figure>
  );
}

export function HiddenWordImageReviewDashboard() {
  const [words, setWords] = useState<HiddenWordImageReview[]>([]);
  const [draftWords, setDraftWords] = useState<Record<string, string>>({});
  const [draftQueries, setDraftQueries] = useState<Record<string, string>>({});
  const [level, setLevel] = useState<ProgressionLevel | "all">("all");
  const [status, setStatus] = useState<"all" | BrowserImageReviewStatus>("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [batchProgress, setBatchProgress] = useState<{
    current: number;
    total: number;
    word: string;
  } | null>(null);
  const stopBatchRef = useRef(false);

  async function loadWords() {
    setLoading(true);
    setNotice(null);
    try {
      const response = await apiFetch("/api/hidden-image-review", {
        cache: "no-store",
      });
      const payload = (await response.json()) as {
        words?: HiddenWordImageReview[];
        error?: string;
      };
      if (!response.ok)
        throw new Error(
          payload.error ?? "Could not load Hidden Words image reviews.",
        );
      const next = payload.words ?? [];
      setWords(next);
      setDraftWords(
        Object.fromEntries(next.map((word) => [word.wordKey, word.word])),
      );
      setDraftQueries(
        Object.fromEntries(
          next.map((word) => [word.wordKey, word.searchQuery]),
        ),
      );
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error
            ? error.message
            : "Could not load image reviews.",
      });
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    void Promise.resolve().then(loadWords);
  }, []);
  const focusedWords = useMemo(() => {
    if (typeof window === "undefined") return null;
    const focus = new URLSearchParams(window.location.search).get("focus");
    return focus
      ? focus
          .split("|")
          .map((value) => value.trim().toLocaleLowerCase())
          .filter(Boolean)
      : null;
  }, []);
  const counts = useMemo(
    () =>
      words.reduce(
        (summary, word) => {
          summary[word.status] += 1;
          return summary;
        },
        { pending: 0, approved: 0, discarded: 0 },
      ),
    [words],
  );
  const visibleWords = useMemo(
    () =>
      words.filter((word) => {
        if (focusedWords && !focusedWords.includes(word.wordKey)) return false;
        if (level !== "all" && !word.levels.includes(level)) return false;
        if (status !== "all" && word.status !== status) return false;
        const needle = query.trim().toLocaleLowerCase();
        return (
          !needle ||
          `${word.word} ${word.wordKey} ${word.levels.join(" ")} ${word.occurrences.map((item) => item.setId).join(" ")}`
            .toLocaleLowerCase()
            .includes(needle)
        );
      }),
    [focusedWords, level, query, status, words],
  );
  const pendingWithoutCandidates = visibleWords.filter(
    (word) => word.status === "pending" && word.candidates.length === 0,
  );
  const affectedOccurrences = words.reduce(
    (sum, word) => sum + word.occurrenceCount,
    0,
  );
  function updateWord(wordKey: string, review: ReviewResponse) {
    setWords((current) =>
      current.map((word) =>
        word.wordKey === wordKey
          ? {
              ...word,
              ...review,
              wordEdited: review.word !== word.originalWord,
            }
          : word,
      ),
    );
    setDraftWords((current) => ({ ...current, [wordKey]: review.word }));
    setDraftQueries((current) => ({
      ...current,
      [wordKey]: review.searchQuery,
    }));
  }
  async function renameWord(word: HiddenWordImageReview) {
    const replacement = (draftWords[word.wordKey] ?? word.word).trim();
    if (!replacement) {
      setNotice({
        tone: "error",
        text: `Add a replacement word for “${word.word}”.`,
      });
      return;
    }
    if (replacement === word.word) {
      setNotice({ tone: "success", text: `“${word.word}” is already saved.` });
      return;
    }
    setBusy(word.wordKey);
    setNotice(null);
    try {
      const response = await apiFetch("/api/hidden-image-review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          wordKey: word.wordKey,
          action: "rename",
          word: replacement,
        }),
      });
      const payload = (await response.json()) as ReviewResponse;
      if (!response.ok)
        throw new Error(payload.error ?? "Could not save the word.");
      updateWord(word.wordKey, payload);
      setNotice({
        tone: "success",
        text: `Updated the word to “${replacement}”. Existing photo options were cleared for re-verification.`,
      });
    } catch (error) {
      setNotice({
        tone: "error",
        text:
          error instanceof Error ? error.message : "Could not save the word.",
      });
    } finally {
      setBusy(null);
    }
  }
  async function fetchCandidates(word: HiddenWordImageReview) {
    const searchQuery = (draftQueries[word.wordKey] ?? "").trim();
    if (!searchQuery) {
      setNotice({
        tone: "error",
        text: `Add a search phrase for “${word.word}”.`,
      });
      return;
    }
    setBusy(word.wordKey);
    setNotice(null);
    try {
      const response = await apiFetch("/api/hidden-image-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordKey: word.wordKey, query: searchQuery }),
      });
      const payload = (await response.json()) as ReviewResponse;
      if (!response.ok)
        throw new Error(payload.error ?? "Image search failed.");
      updateWord(word.wordKey, payload);
      setNotice({
        tone: "success",
        text: `Three realistic photo options fetched for “${word.word}”.`,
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
    if (batchProgress || !pendingWithoutCandidates.length) return;
    stopBatchRef.current = false;
    const targets = [...pendingWithoutCandidates];
    setNotice(null);
    let successful = 0;
    for (let index = 0; index < targets.length; index += 1) {
      if (stopBatchRef.current) break;
      const word = targets[index];
      setBatchProgress({
        current: index + 1,
        total: targets.length,
        word: word.word,
      });
      setBusy(word.wordKey);
      try {
        const response = await apiFetch("/api/hidden-image-review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            wordKey: word.wordKey,
            query: (draftQueries[word.wordKey] ?? word.searchQuery).trim(),
          }),
        });
        const payload = (await response.json()) as ReviewResponse;
        if (response.ok && payload.candidates?.length) {
          updateWord(word.wordKey, payload);
          successful += 1;
        }
      } catch {
        /* Continue the batch so one provider failure does not stop review. */
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    setBusy(null);
    setBatchProgress(null);
    setNotice({
      tone: stopBatchRef.current ? "error" : "success",
      text: `${stopBatchRef.current ? "Batch stopped" : "Finished"}: fetched options for ${successful} of ${targets.length} words.`,
    });
  }
  async function reviewCandidate(
    word: HiddenWordImageReview,
    action: "approve" | "discard",
    candidate?: BrowserImageCandidate,
  ) {
    setBusy(word.wordKey);
    setNotice(null);
    try {
      const response = await apiFetch("/api/hidden-image-review", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordKey: word.wordKey, action, candidate }),
      });
      const payload = (await response.json()) as ReviewResponse;
      if (!response.ok)
        throw new Error(payload.error ?? "Image review failed.");
      updateWord(word.wordKey, payload);
      const warning = payload.warnings?.length
        ? ` ${payload.warnings.join(" ")}`
        : "";
      setNotice({
        tone: "success",
        text:
          action === "approve"
            ? `Approved a realistic photo for “${word.word}”; applied to ${word.occurrenceCount} occurrences.${warning}`
            : `Discarded options for “${word.word}”.`,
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
      aria-labelledby="hidden-image-review-title"
    >
      <header className={styles.heading}>
        <div>
          <span>HIDDEN WORDS · IMAGE REVIEW</span>
          <h2 id="hidden-image-review-title">Realistic photo desk</h2>
          <p>
            Review one photo per repeated word and reuse the approved image
            across every affected level, block, and set.
          </p>
        </div>
        <div className={styles.headerActions}>
          {batchProgress ? (
            <button
              className={styles.stopButton}
              onClick={() => {
                stopBatchRef.current = true;
              }}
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
            disabled={Boolean(batchProgress)}
            onClick={() => void loadWords()}
            type="button"
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </header>
      {batchProgress && (
        <div className={styles.batchBanner} role="status">
          <Loader2 className={styles.spinner} size={16} />
          <span>
            Fetching options for <strong>{batchProgress.word}</strong> (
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
      <div className={styles.metrics}>
        <div>
          <span>Unique words</span>
          <strong>{words.length}</strong>
        </div>
        <div>
          <span>Affected occurrences</span>
          <strong>{affectedOccurrences}</strong>
        </div>
        <div>
          <span>Pending</span>
          <strong>{counts.pending}</strong>
        </div>
        <div>
          <span>Approved</span>
          <strong>{counts.approved}</strong>
        </div>
      </div>
      <div className={styles.filters}>
        <label>
          <span>Find a word</span>
          <div>
            <Search size={14} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Word, level, or set ID"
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
            onChange={(event) =>
              setStatus(event.target.value as "all" | BrowserImageReviewStatus)
            }
          >
            <option value="all">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="discarded">Discarded</option>
          </select>
        </label>
        <strong>{visibleWords.length} shown</strong>
      </div>
      {notice && (
        <div
          className={`${styles.notice} ${notice.tone === "error" ? styles.noticeError : styles.noticeSuccess}`}
          role="status"
        >
          {notice.text}
        </div>
      )}
      {loading && (
        <div className={styles.empty}>Loading Hidden Words image reviews…</div>
      )}
      {!loading && !visibleWords.length && (
        <div className={styles.empty}>No words match these filters.</div>
      )}
      <div className={styles.list}>
        {visibleWords.map((word) => {
          const isBusy = busy === word.wordKey;
          const legacy = word.legacySelectedCandidate;
          const current = word.selectedCandidate;
          const showLegacy = Boolean(
            legacy && (!current || !sameSelection(current, legacy)),
          );
          return (
            <article
              className={`${styles.card} ${styles[`status${word.status[0].toUpperCase()}${word.status.slice(1)}` as keyof typeof styles] ?? ""}`}
              key={word.wordKey}
            >
              <header className={styles.cardHeader}>
                <div className={styles.cardTitle}>
                  <span>
                    {word.levels.join(" · ")} · {word.occurrenceCount}{" "}
                    occurrence{word.occurrenceCount === 1 ? "" : "s"}
                  </span>
                  <h3>{word.word}</h3>
                  <div className={styles.wordEditor}>
                    <label>
                      <span>Edit word</span>
                      <input
                        aria-label={`Edit ${word.word}`}
                        value={draftWords[word.wordKey] ?? word.word}
                        onChange={(event) =>
                          setDraftWords((current) => ({
                            ...current,
                            [word.wordKey]: event.target.value,
                          }))
                        }
                      />
                    </label>
                    <button
                      disabled={isBusy || Boolean(batchProgress)}
                      onClick={() => void renameWord(word)}
                      type="button"
                    >
                      <Check size={13} /> Save word
                    </button>
                  </div>
                  <small>
                    {word.wordEdited ? `Original: ${word.originalWord} · ` : ""}
                    {word.wordKey}
                  </small>
                </div>
                <div className={styles.cardActions}>
                  <span className={styles.statusBadge}>
                    {word.status.toUpperCase()}
                  </span>
                  {legacy && (
                    <span className={styles.legacyBadge}>
                      OLD SELECTION FOUND
                    </span>
                  )}
                </div>
              </header>
              <div className={styles.searchRow}>
                <label>
                  <span>Image search phrase</span>
                  <input
                    value={draftQueries[word.wordKey] ?? ""}
                    onChange={(event) =>
                      setDraftQueries((current) => ({
                        ...current,
                        [word.wordKey]: event.target.value,
                      }))
                    }
                  />
                </label>
                <button
                  className={styles.fetchButton}
                  disabled={isBusy || Boolean(batchProgress)}
                  onClick={() => void fetchCandidates(word)}
                  type="button"
                >
                  <ImageIcon size={15} />{" "}
                  {isBusy ? "Working…" : "Fetch 3 options"}
                </button>
                {word.candidates.length > 0 && (
                  <button
                    className={styles.discardButton}
                    disabled={isBusy || Boolean(batchProgress)}
                    onClick={() => void reviewCandidate(word, "discard")}
                    type="button"
                  >
                    Discard options
                  </button>
                )}
              </div>
              <div className={styles.currentAsset}>
                <span>Current illustration</span>
                <div className={styles.currentAssetPreview}>
                  {word.currentImage ? (
                    <Image
                      className={styles.currentAssetImage}
                      src={word.currentImage.src}
                      alt={word.currentImage.alt || `${word.word} illustration`}
                      fill
                      sizes="120px"
                      unoptimized={word.currentImage.src.endsWith(".svg")}
                    />
                  ) : (
                    <em>No current image</em>
                  )}
                </div>
                <small>
                  {word.currentImage?.creator ?? "Existing content asset"}
                </small>
              </div>
              {legacy && (current || showLegacy) && (
                <section
                  className={styles.selectionComparison}
                  aria-label={`Saved image selections for ${word.word}`}
                >
                  <div>
                    <span className={styles.selectionHeading}>
                      Saved selections to verify
                    </span>
                    <p className={styles.selectionHint}>
                      The old version is shown for comparison and is not applied
                      automatically.
                    </p>
                  </div>
                  <div className={styles.selectionGrid}>
                    {current && (
                      <SelectionPreview
                        label="CURRENT SELECTION"
                        candidate={current}
                      />
                    )}
                    {showLegacy && (
                      <SelectionPreview
                        label="OLD VERSION · VERIFY"
                        candidate={legacy}
                        legacy
                      />
                    )}
                  </div>
                </section>
              )}
              <div className={styles.candidates}>
                {word.candidates.length
                  ? word.candidates.map((candidate, index) => {
                      const selected =
                        word.selectedCandidate?.provider ===
                          candidate.provider &&
                        word.selectedCandidate.id === candidate.id;
                      const selectCandidate = () => {
                        if (!selected && !isBusy && !batchProgress)
                          void reviewCandidate(word, "approve", candidate);
                      };
                      return (
                        <figure
                          className={`${styles.candidate} ${selected ? styles.selectedCandidate : ""}`}
                          key={`${candidate.provider}-${candidate.id}`}
                        >
                          <div
                            className={styles.candidateImage}
                            role="button"
                            tabIndex={
                              selected || isBusy || Boolean(batchProgress)
                                ? -1
                                : 0
                            }
                            aria-label={`Approve option ${index + 1} for ${word.word}`}
                            onClick={selectCandidate}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                selectCandidate();
                              }
                            }}
                          >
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
                              void reviewCandidate(word, "approve", candidate)
                            }
                            type="button"
                          >
                            <Check size={14} />{" "}
                            {selected ? "Approved" : "Approve photo"}
                          </button>
                        </figure>
                      );
                    })
                  : [1, 2, 3].map((slot) => (
                      <div className={styles.candidatePlaceholder} key={slot}>
                        <span>OPTION {slot}</span>
                        <p>
                          {word.status === "discarded"
                            ? "Discarded"
                            : "Fetch candidates"}
                        </p>
                      </div>
                    ))}
              </div>
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-semibold text-stone-600">
                  Show all {word.occurrenceCount} affected sets
                </summary>
                <ul className={layout.searchTerms}>
                  {word.occurrences.map((occurrence) => (
                    <li
                      key={`${occurrence.level}-${occurrence.setId}-${occurrence.termId}`}
                    >
                      {occurrence.level} · Block {occurrence.block} ·{" "}
                      {occurrence.setId}
                      {occurrence.topic ? ` · ${occurrence.topic}` : ""}
                    </li>
                  ))}
                </ul>
              </details>
            </article>
          );
        })}
      </div>
    </section>
  );
}
