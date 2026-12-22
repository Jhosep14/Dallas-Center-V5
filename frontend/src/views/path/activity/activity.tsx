"use client";

import { ArrowLeft } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { ProgressionLevel } from "@/graphql/types";
import { action, useResource } from "@/graphql/useResource";
import { localizeVocabularyGame } from "@/i18n";
import { AccountPending } from "@/views/components/AccessGate";
import { useAccount } from "@/views/components/AccountProvider";
import { GameLoading } from "@/views/games/components/GameLoading";
import { RoundSourceProvider } from "@/views/games/shared/round-source";
import { vocabularyGames } from "@/views/games/shared/vocabulary/vocabulary.data";
import type { Prompt } from "@/views/games/word-blast/game";
import { activityLabel, type PathActivityData } from "../data/path-types";
import { savePathScore } from "../data/path-scores";
import styles from "./activity.module.css";
import { VideoPlayer } from "./VideoPlayer";

const loading = () => <GameLoading />;
const GAMES = {
  "the-grammar": dynamic(
    () =>
      import("@/views/games/the-grammar/the-grammar").then((m) => m.SyntaxGame),
    { loading },
  ),
  "deep-vocabulary": dynamic(
    () =>
      import("@/views/games/deep-vocabulary/deep-vocabulary").then(
        (m) => m.DeepVocabularyGame,
      ),
    { loading },
  ),
  "hidden-words": dynamic(
    () =>
      import("@/views/games/hidden-words/hidden-words").then(
        (m) => m.HiddenVocabularyGame,
      ),
    { loading },
  ),
  strands: dynamic(
    () => import("@/views/games/strands/strands").then((m) => m.StrandsGame),
    { loading },
  ),
};
const WordBlast = dynamic(() => import("@/views/games/word-blast/word-blast"), {
  loading,
});

type ActivityData = {
  level: ProgressionLevel;
  unit: { number: number; title: string };
  activity: PathActivityData;
  round: { id: string; block: number; content: unknown } | null;
};
type Result = "saving" | "completed" | "retry" | "error";

function BackLink({ es, light }: { es: boolean; light?: boolean }) {
  const label = es ? "Volver al camino" : "Back to the path";
  return (
    <Link
      href="/path"
      className={light ? styles.backLight : styles.back}
      aria-label={label}
      title={label}
    >
      <ArrowLeft size={21} strokeWidth={1.8} aria-hidden="true" />
    </Link>
  );
}

function VideoActivity({ data, es }: { data: ActivityData; es: boolean }) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const { activity, unit } = data;

  async function finish() {
    setSaving(true);
    setError(false);
    try {
      await action("/api/path/complete", { id: activity.id });
      window.sessionStorage.setItem("dallas-path:just-completed", activity.id);
      router.push("/path");
    } catch {
      setError(true);
      setSaving(false);
    }
  }

  return (
    <main className={styles.video}>
      <BackLink es={es} light />
      <div className="flex w-full max-w-3xl flex-col gap-4">
        <span className="text-sm font-bold opacity-70">
          {unit.title} · {activityLabel(activity, es)}
        </span>
        <h1 className="text-3xl font-extrabold">{activity.title}</h1>
        <VideoPlayer title={activity.title} />
        <button
          type="button"
          className={styles.primary}
          disabled={saving}
          onClick={() => void finish()}
        >
          {es ? "Continuar" : "Continue"}
        </button>
        {error && (
          <p role="alert">
            {es
              ? "No se pudo guardar tu avance. Inténtalo de nuevo."
              : "Your progress could not be saved. Try again."}
          </p>
        )}
      </div>
    </main>
  );
}

function ResultBar({
  result,
  es,
  onRetrySave,
}: {
  result: Result;
  es: boolean;
  onRetrySave: () => void;
}) {
  const message = {
    saving: es ? "Guardando tu avance…" : "Saving your progress…",
    completed: es ? "¡Actividad completada!" : "Activity complete!",
    retry: es
      ? "Necesitas al menos 80 % para avanzar."
      : "You need at least 80% to move on.",
    error: es
      ? "No se pudo guardar tu avance."
      : "Your progress could not be saved.",
  }[result];
  return (
    <div className={styles.result} role="status">
      <strong>{message}</strong>
      {result === "error" ? (
        <button type="button" className={styles.primary} onClick={onRetrySave}>
          {es ? "Reintentar" : "Try again"}
        </button>
      ) : (
        result !== "saving" && (
          <Link href="/path" className={styles.primary}>
            {result === "completed"
              ? es
                ? "Continuar"
                : "Continue"
              : es
                ? "Volver al camino"
                : "Back to the path"}
          </Link>
        )
      )}
    </div>
  );
}

function GameActivity({
  data,
  es,
  onReplay,
}: {
  data: ActivityData;
  es: boolean;
  onReplay: () => void;
}) {
  const router = useRouter();
  const { locale, session } = useAccount();
  const [score, setScore] = useState<[number, number]>([0, 0]);
  const [result, setResult] = useState<Result | null>(null);
  const { activity, level } = data;
  const round = data.round!;

  const report = useCallback(
    (correct: number, total: number) => {
      setScore([correct, total]);
      savePathScore(session?.id, activity.id, correct, total);
      setResult("saving");
      action<{ completed: boolean }>("/api/path/complete", {
        id: activity.id,
        correct,
        total,
      }).then(
        ({ completed }) => {
          if (completed) {
            window.sessionStorage.setItem(
              "dallas-path:just-completed",
              activity.id,
            );
          }
          setResult(completed ? "completed" : "retry");
        },
        () => setResult("error"),
      );
    },
    [activity.id, session?.id],
  );
  const source = useMemo(
    () => ({
      level,
      block: round.block,
      setId: round.id,
      content: round.content,
      report,
      replay: onReplay,
    }),
    [level, onReplay, report, round],
  );

  if (activity.game === "word-blast")
    return (
      <WordBlast
        deck={(round.content as { deck: Prompt[] }).deck}
        exitLabel="Volver al camino"
        onExit={() => router.push("/path")}
        onFinish={(won) => report(won ? 1 : 0, 1)}
      />
    );

  const Game = GAMES[activity.game!];
  const game = vocabularyGames.find(({ id }) => id === activity.game)!;
  return (
    <div className="relative min-h-[100svh]" data-game-container>
      <BackLink es={es} light={activity.game === "strands"} />
      <RoundSourceProvider value={source}>
        <Game game={localizeVocabularyGame(game, locale)} />
      </RoundSourceProvider>
      {result && (
        <ResultBar
          result={result}
          es={es}
          onRetrySave={() => report(...score)}
        />
      )}
    </div>
  );
}

function ActivityLoader({ activityId }: { activityId: string }) {
  const { locale, session, openAuth } = useAccount();
  const es = locale === "es";
  const { data, error, setData, refresh } = useResource<ActivityData | null>(
    session?.onboardingComplete
      ? `/api/path/activity?id=${encodeURIComponent(activityId)}`
      : null,
    null,
  );
  const replay = useCallback(() => {
    setData(null);
    void refresh();
  }, [refresh, setData]);

  if (!session || !session.onboardingComplete || error)
    return (
      <main className={styles.video}>
        <BackLink es={es} light />
        <div className="flex flex-col items-center gap-4 text-center">
          <p role={error ? "alert" : undefined}>
            {error
              ? es
                ? "Esta actividad no está disponible todavía."
                : "This activity is not available yet."
              : es
                ? "Necesitas una cuenta completa para seguir el camino."
                : "You need a complete account to follow the path."}
          </p>
          {error ? (
            <button type="button" className={styles.primary} onClick={replay}>
              {es ? "Reintentar" : "Try again"}
            </button>
          ) : session ? (
            <Link href="/onboarding" className={styles.primary}>
              {es ? "Completar perfil" : "Finish profile"}
            </Link>
          ) : (
            <button type="button" className={styles.primary} onClick={openAuth}>
              {es ? "Iniciar sesión" : "Sign in"}
            </button>
          )}
        </div>
      </main>
    );
  if (!data) return <GameLoading />;
  return data.round ? (
    <GameActivity key={data.round.id} data={data} es={es} onReplay={replay} />
  ) : (
    <VideoActivity data={data} es={es} />
  );
}

export default function PathActivity({ activityId }: { activityId: string }) {
  const { ready } = useAccount();
  return ready ? (
    <ActivityLoader activityId={activityId} />
  ) : (
    <AccountPending>
      <GameLoading />
    </AccountPending>
  );
}
