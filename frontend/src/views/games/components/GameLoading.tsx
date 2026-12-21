"use client";

import { useAccount } from "@/views/components/AccountProvider";
import styles from "./game-loading.module.css";

/** Shared route, module, session, and exercise loading state. */
export function GameLoading({ error }: { error?: string | null }) {
  const { locale } = useAccount();
  return (
    <div
      className={styles.loading}
      role={error ? "alert" : "status"}
      aria-live="polite"
      aria-busy={!error}
    >
      {!error && (
        <picture>
          <source
            media="(prefers-reduced-motion: reduce)"
            srcSet="/assets/loading/game-loading-static.svg"
          />
          {/* Preserve the supplied SVG's native animation. */}
          <img
            src="/assets/loading/game-loading.svg"
            width="180"
            height="180"
            alt=""
          />
        </picture>
      )}
      <p>
        {error ||
          (locale === "es"
            ? "Preparando tu juego…"
            : "Getting your game ready…")}
      </p>
    </div>
  );
}
