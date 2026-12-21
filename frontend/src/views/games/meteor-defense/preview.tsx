"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requestGraphQL } from "@/graphql/core-client";
import MeteorDefense from "./meteor-defense";
import type { Mode, Word } from "./game";
import s from "./meteor-defense.module.css";

export default function MeteorPreview({
  initialMode,
  catalog = false,
}: {
  initialMode: Mode;
  catalog?: boolean;
}) {
  const router = useRouter();
  const exit = catalog ? () => router.push("/games") : undefined;
  const [mode, setMode] = useState(initialMode);
  const [request, setRequest] = useState(0);
  const [waves, setWaves] = useState<Word[][] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const response = await requestGraphQL(
        catalog
          ? "query MeteorDefensePractice { waves: meteorDefensePractice { english spanish } }"
          : "query MeteorDefenseDemo { meteorDefenseDemo { english spanish } }",
        {},
        { signal: controller.signal },
      );
      const rounds: Word[][] = catalog
        ? response.data?.waves
        : response.data?.meteorDefenseDemo;
      if (!rounds?.length) throw new Error("Demo unavailable");
      if (!controller.signal.aborted) setWaves(rounds);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [request, catalog]);
  function retry() {
    setFailed(false);
    setWaves(null);
    setRequest((v) => v + 1);
  }
  if (!waves)
    return (
      <main className={s.loading}>
        {failed ? (
          <>
            <p>No se pudo cargar el vocabulario A1.</p>
            <button onClick={retry}>Reintentar</button>
            {exit && <button onClick={exit}>Volver a juegos</button>}
          </>
        ) : (
          <p>Preparando la base…</p>
        )}
      </main>
    );
  return (
    <MeteorDefense
      key={request}
      waves={waves}
      mode={mode}
      onMode={(next) => {
        setMode(next);
        if (catalog) return;
        const url = new URL(location.href);
        url.searchParams.set("mode", next);
        history.replaceState(history.state, "", url);
      }}
      onRestart={retry}
      onExit={exit}
    />
  );
}
