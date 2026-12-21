"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { requestGraphQL } from "@/graphql/core-client";
import type { Prompt } from "./game";
import WordBlast from "./word-blast";
import styles from "./word-blast.module.css";

export default function Preview({ catalog = false }: { catalog?: boolean }) {
  const router = useRouter();
  const exit = catalog ? () => router.push("/games") : undefined;
  const [request, setRequest] = useState(0);
  const [deck, setDeck] = useState<Prompt[]>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      const result = await requestGraphQL(
        catalog
          ? "query WordBlastPractice {deck: wordBlastPractice {english spanish gaps}}"
          : "query WordBlastDemo {wordBlastDemo {english spanish gaps}}",
        {},
        { signal: controller.signal },
      );
      const words: Prompt[] = catalog
        ? result.data?.deck
        : result.data?.wordBlastDemo;
      if (!words?.length) throw new Error("Missing A1 demo data");
      if (!controller.signal.aborted) setDeck(words);
    }
    load().catch(() => {
      if (!controller.signal.aborted) setFailed(true);
    });
    return () => controller.abort();
  }, [catalog, request]);
  if (!deck)
    return (
      <main className={styles.loading}>
        {failed ? (
          <>
            <p>No se pudo cargar el vocabulario.</p>
            <button
              onClick={() => {
                setFailed(false);
                setRequest((n) => n + 1);
              }}
            >
              Reintentar
            </button>
            {exit && <button onClick={exit}>Volver a juegos</button>}
          </>
        ) : (
          <p>Preparando el templo…</p>
        )}
      </main>
    );
  return <WordBlast deck={deck} onExit={exit} />;
}
