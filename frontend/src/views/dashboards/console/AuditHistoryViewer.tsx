"use client";

import { RefreshCw } from "lucide-react";
import styles from "./audit-history-viewer.module.css";
import type { AuditRecord } from "./types";

interface AuditHistoryViewerProps {
  audit: AuditRecord[];
  loading: boolean;
  onRefresh: () => void;
}

export function AuditHistoryViewer({
  audit,
  loading,
  onRefresh,
}: AuditHistoryViewerProps) {
  return (
    <div>
      <div className={styles.toolbar}>
        <p className="m-0 text-xs text-stone-600">
          Chronological audit record of administrative adjustments.
        </p>
        <button
          className={styles.btnSecondary}
          onClick={onRefresh}
          type="button"
        >
          <RefreshCw size={14} /> Refresh Log
        </button>
      </div>

      <div className={styles.tableWrap}>
        <div className={styles.headerRow}>
          <div>Timestamp</div>
          <div>Action & Target</div>
          <div>Details</div>
          <div>Actor</div>
        </div>
        {audit.map((item) => (
          <div key={item.id} className={styles.auditItem}>
            <div className={styles.auditTime}>
              {new Date(item.created_at).toLocaleString()}
            </div>
            <div>
              <span className={styles.auditAction}>{item.action}</span>
              <div className="text-[10px] text-stone-500">
                {item.target_type}: {item.target_id.slice(0, 16)}…
              </div>
            </div>
            <div className={styles.auditDetails}>{item.details_json}</div>
            <div className={styles.auditActor}>
              {item.actor_email || "System"}
              {item.actor_role && (
                <span className="ml-1 text-[9px] text-stone-400">
                  ({item.actor_role})
                </span>
              )}
            </div>
          </div>
        ))}
        {audit.length === 0 && (
          <div className="py-8 text-center text-xs text-stone-500">
            {loading ? "Loading audit log…" : "No audit records found."}
          </div>
        )}
      </div>
    </div>
  );
}
