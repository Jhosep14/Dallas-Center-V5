"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { subscribeExamAttention } from "./exam-attention";
import attention from "./exam-attention.module.css";
import styles from "@/views/style/test.module.css";

export function ExamAttentionWarning({
  attemptId,
  onShown,
}: {
  attemptId: string | undefined;
  onShown?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (attemptId) return subscribeExamAttention(() => setOpen(true));
  }, [attemptId]);
  useEffect(() => {
    if (!open) return;
    const show = () => {
      if (
        !document.hidden &&
        document.hasFocus() &&
        dialog.current &&
        !dialog.current.open
      ) {
        dialog.current.showModal();
        onShown?.();
      }
    };
    show();
    window.addEventListener("focus", show);
    document.addEventListener("visibilitychange", show);
    return () => {
      window.removeEventListener("focus", show);
      document.removeEventListener("visibilitychange", show);
    };
  }, [open, onShown]);

  const dismiss = () => {
    dialog.current?.close();
    setOpen(false);
  };
  if (!open || !attemptId) return null;
  return (
    <dialog
      ref={dialog}
      className={attention.dialog}
      aria-labelledby="exam-attention-title"
      aria-describedby="exam-attention-description"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <AlertTriangle className={attention.icon} aria-hidden="true" size={28} />
      <h2 id="exam-attention-title" className={styles.examTitle}>
        Stay on your exam tab
      </h2>
      <p id="exam-attention-description">
        You left the exam tab or window. Tab switches and window changes are
        shared with your teacher. Keep this tab open and visible until you
        finish.
      </p>
      <button className={styles.primaryBtn} type="button" onClick={dismiss}>
        Continue exam
      </button>
    </dialog>
  );
}
