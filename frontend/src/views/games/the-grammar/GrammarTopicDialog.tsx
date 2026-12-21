"use client";

import { useEffect } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import styles from "./the-grammar.module.css";

const TOPIC_DIALOG_DURATION_MS = 3000;

type GrammarTopicDialogProps = Readonly<{
  level: string;
  topic: string;
  unitTopic?: string;
  onDismiss: () => void;
}>;

export function GrammarTopicDialog({
  level,
  topic,
  unitTopic,
  onDismiss,
}: GrammarTopicDialogProps) {
  const { locale } = useAccount();
  useEffect(() => {
    const timeout = window.setTimeout(onDismiss, TOPIC_DIALOG_DURATION_MS);
    return () => window.clearTimeout(timeout);
  }, [onDismiss]);

  useEffect(() => {
    const dismissWithEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onDismiss();
    };
    window.addEventListener("keydown", dismissWithEscape);
    return () => window.removeEventListener("keydown", dismissWithEscape);
  }, [onDismiss]);

  return (
    <div className={cx(styles, "syntax-topic-overlay")}>
      <section
        className={cx(styles, "syntax-topic-dialog")}
        role="dialog"
        aria-modal="true"
        aria-labelledby="grammar-topic-title"
        aria-describedby="grammar-topic-description"
      >
        <span className={cx(styles, "syntax-topic-eyebrow")}>
          {locale === "es" ? "LA GRAMÁTICA" : "THE GRAMMAR"} · {level}
        </span>
        <p id="grammar-topic-description">
          {locale === "es" ? "TU PRÓXIMO TEMA" : "YOUR NEXT TOPIC"}
        </p>
        <h2 id="grammar-topic-title">{topic}</h2>
        {unitTopic && <small>{unitTopic}</small>}
        <div className={cx(styles, "syntax-topic-progress")} aria-hidden="true">
          <i />
        </div>
        <button type="button" onClick={onDismiss}>
          {locale === "es" ? "SALTAR" : "SKIP"} <b>→</b>
        </button>
      </section>
    </div>
  );
}
