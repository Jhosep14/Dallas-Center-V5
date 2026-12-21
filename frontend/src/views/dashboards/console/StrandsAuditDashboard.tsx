"use client";

import { apiFetch } from "@/graphql/client";

import {
  CheckCircle2,
  RefreshCw,
  Search,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";
import styles from "./strands-audit-dashboard.module.css";
import type { StrandsAuditPayload, StrandsAuditSet } from "./types";

const levels: ProgressionLevel[] = [
  "A1",
  "A1+",
  "A2",
  "A2+",
  "B1",
  "B1+",
  "B2",
  "B2+",
];

export function StrandsAuditDashboard() {
  const [level, setLevel] = useState<ProgressionLevel>("A1+");
  const [payload, setPayload] = useState<StrandsAuditPayload | null>(null);
  const [selectedId, setSelectedId] = useState<string>("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | "passed" | "failed">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextLevel: ProgressionLevel) => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch(
        `/api/developer/strands-audit?level=${encodeURIComponent(nextLevel)}`,
        { cache: "no-store" },
      );
      const result = (await response.json()) as StrandsAuditPayload & {
        error?: string;
      };
      if (!response.ok)
        throw new Error(result.error || "Unable to audit Strands content.");
      setPayload(result);
      setSelectedId((current) =>
        result.sets.some((set) => set.id === current)
          ? current
          : (result.sets[0]?.id ?? ""),
      );
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to audit Strands content.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let canceled = false;
    const execute = async () => {
      await Promise.resolve();
      if (!canceled) await load(level);
    };
    void execute();
    return () => {
      canceled = true;
    };
  }, [level, load]);

  const filteredSets = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return (payload?.sets ?? []).filter((set) => {
      const matchesStatus =
        status === "all" || (status === "passed" ? set.passed : !set.passed);
      const matchesQuery =
        !normalizedQuery ||
        `${set.id} ${set.theme} ${set.paths.map((path) => path.word).join(" ")}`
          .toLowerCase()
          .includes(normalizedQuery);
      return matchesStatus && matchesQuery;
    });
  }, [payload, query, status]);
  const selected =
    filteredSets.find((set) => set.id === selectedId) ?? filteredSets[0];
  const totals = payload?.summaries.reduce(
    (result, summary) => ({
      total: result.total + summary.total,
      passed: result.passed + summary.passed,
      failed: result.failed + summary.failed,
    }),
    { total: 0, passed: 0, failed: 0 },
  );

  return (
    <section aria-labelledby="strands-audit-title">
      <div className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Live corpus validation</p>
          <h2 id="strands-audit-title">Strands Quality Dashboard</h2>
          <p>
            Inspect generated paths, edge-spanning spangrams, filler coverage,
            duplicate locations, and uncounted category words.
          </p>
        </div>
        <button
          className={styles.refreshButton}
          onClick={() => void load(level)}
          type="button"
        >
          <RefreshCw size={15} /> Re-run audit
        </button>
      </div>

      {error && (
        <div className={styles.error} role="alert">
          {error}
        </div>
      )}
      <div className={styles.metrics} aria-busy={loading}>
        <Metric
          label="Corpus passed"
          value={`${totals?.passed ?? 0}/${totals?.total ?? 720}`}
          good={!totals?.failed}
        />
        <Metric
          label="Failures"
          value={String(totals?.failed ?? 0)}
          good={!totals?.failed}
        />
        <Metric
          label="Generator"
          value={payload?.generatorVersion ?? "—"}
          good={Boolean(payload?.generatorVersion)}
        />
        <Metric
          label={`${level} coverage`}
          value={`${payload?.summaries.find((summary) => summary.level === level)?.averageCoverage ?? "—"}/48`}
          good
        />
      </div>

      <div className={styles.levels} aria-label="Filter by level">
        {levels.map((option) => (
          <button
            className={option === level ? styles.levelActive : undefined}
            key={option}
            onClick={() => setLevel(option)}
            type="button"
          >
            {option}
          </button>
        ))}
      </div>

      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search size={15} />
          <input
            aria-label="Search Strands sets"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search set, theme, or word"
            value={query}
          />
        </label>
        <select
          aria-label="Filter audit status"
          onChange={(event) => setStatus(event.target.value as typeof status)}
          value={status}
        >
          <option value="all">All results</option>
          <option value="passed">Passed</option>
          <option value="failed">Failed</option>
        </select>
        <span>{filteredSets.length} sets</span>
      </div>

      <div className={styles.workspace}>
        <div className={styles.setList}>
          {loading && <p className={styles.empty}>Auditing boards…</p>}
          {!loading && !filteredSets.length && (
            <p className={styles.empty}>No sets match these filters.</p>
          )}
          {filteredSets.map((set) => (
            <SetButton
              active={set.id === selected?.id}
              key={set.id}
              onSelect={setSelectedId}
              set={set}
            />
          ))}
        </div>
        <div className={styles.inspector}>
          {selected ? (
            <BoardInspector set={selected} />
          ) : (
            <p className={styles.empty}>Choose a set to inspect.</p>
          )}
        </div>
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  good,
}: {
  label: string;
  value: string;
  good: boolean;
}) {
  return (
    <div className={styles.metric}>
      <span>{label}</span>
      <strong>{value}</strong>
      {good ? <CheckCircle2 size={16} /> : <TriangleAlert size={16} />}
    </div>
  );
}

function SetButton({
  active,
  onSelect,
  set,
}: {
  active: boolean;
  onSelect: (id: string) => void;
  set: StrandsAuditSet;
}) {
  return (
    <button
      className={`${styles.setButton} ${active ? styles.setButtonActive : ""}`}
      onClick={() => onSelect(set.id)}
      type="button"
    >
      <span>
        <strong>{set.theme}</strong>
        <small>{set.id}</small>
      </span>
      <i className={set.passed ? styles.pass : styles.fail}>
        {set.passed ? "Pass" : `${set.issues.length} issues`}
      </i>
    </button>
  );
}

function BoardInspector({ set }: { set: StrandsAuditSet }) {
  const tileKinds = new Map<string, "theme" | "spangram">();
  set.paths.forEach((path) =>
    path.coords.forEach(([row, col]) =>
      tileKinds.set(`${row},${col}`, path.kind),
    ),
  );
  return (
    <div>
      <div className={styles.inspectorHeader}>
        <div>
          <span>
            Block {set.block} · {set.level}
          </span>
          <h3>{set.theme}</h3>
          <code>{set.id}</code>
        </div>
        <div className={set.passed ? styles.statusPass : styles.statusFail}>
          {set.passed ? <ShieldCheck size={17} /> : <TriangleAlert size={17} />}
          {set.passed ? "All checks passed" : "Review required"}
        </div>
      </div>
      <div className={styles.board}>
        {set.grid.map((row, rowIndex) =>
          row.map((letter, colIndex) => (
            <span
              className={
                tileKinds.get(`${rowIndex},${colIndex}`) === "spangram"
                  ? styles.spangramTile
                  : tileKinds.has(`${rowIndex},${colIndex}`)
                    ? styles.themeTile
                    : styles.fillerTile
              }
              key={`${rowIndex}-${colIndex}`}
            >
              {letter}
            </span>
          )),
        )}
      </div>
      <div className={styles.legend}>
        <span>
          <i className={styles.themeSwatch} /> Theme path
        </span>
        <span>
          <i className={styles.spangramSwatch} /> Spangram
        </span>
        <span>
          <i className={styles.fillerSwatch} /> Neutral filler
        </span>
      </div>
      <div className={styles.wordList}>
        {set.paths.map((path) => (
          <span
            className={
              path.kind === "spangram" ? styles.spangramWord : undefined
            }
            key={`${path.kind}-${path.word}`}
          >
            {path.word}
            {path.kind === "spangram" ? " · spangram" : ""}
          </span>
        ))}
      </div>
      <dl className={styles.details}>
        <div>
          <dt>Covered cells</dt>
          <dd>{set.coverage}/48</dd>
        </div>
        <div>
          <dt>Neutral filler</dt>
          <dd>{set.fillerCells}</dd>
        </div>
        <div>
          <dt>Answers with alternate paths</dt>
          <dd>{set.alternatePathWords.length}</dd>
        </div>
        <div>
          <dt>Category decoys</dt>
          <dd>{set.sourceDecoys.length}</dd>
        </div>
      </dl>
      {set.issues.length > 0 && (
        <ul className={styles.issues}>
          {set.issues.map((issue, index) => (
            <li key={`${issue.code}-${index}`}>
              <strong>{issue.code}</strong>
              {issue.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
