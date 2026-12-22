"use client";
import layout from "./play.module.css";

import dynamic from "next/dynamic";
import Link from "next/link";
import type { ReactNode } from "react";
import { localizeVocabularyGame } from "@/i18n/index";
import { AccountPending } from "@/views/components/AccessGate";
import { useAccount } from "@/views/components/AccountProvider";
import { GameLevelPicker } from "@/views/games/components/GameLevelPicker";
import { GameLoading } from "@/views/games/components/GameLoading";
import { GameBackLink } from "@/views/games/components/GamePrimitives";
import type { PracticeGame } from "@/views/games/data/games-data";
import { useGameSession } from "@/views/games/shared/useGameSession";
import {
  getGameContentLevels,
  isGameAvailableAtLevel,
} from "@/views/games/shared/vocabulary/game-eligibility";
import type { VocabularyGame } from "@/views/games/shared/vocabulary/vocabulary.types";

const MeteorDefense = dynamic(
  () => import("@/views/games/meteor-defense/preview"),
  {
    loading: () => <GameLoading />,
  },
);
const WordBlast = dynamic(() => import("@/views/games/word-blast/preview"), {
  loading: () => <GameLoading />,
});
const Dragop = dynamic(() => import("@/views/games/listen-place/preview"), {
  loading: () => <GameLoading />,
});

const PartyPopGame = dynamic(
  () => import("@/views/games/party-pop/party-pop").then((m) => m.PartyPopGame),
  { loading: () => <GameLoading /> },
);
const ConnectionsGame = dynamic(
  () =>
    import("@/views/games/connections/connections").then(
      (module) => module.ConnectionsGame,
    ),
  { loading: () => <GameLoading /> },
);
const DeepVocabularyGame = dynamic(
  () =>
    import("@/views/games/deep-vocabulary/deep-vocabulary").then(
      (module) => module.DeepVocabularyGame,
    ),
  { loading: () => <GameLoading /> },
);
const HiddenVocabularyGame = dynamic(
  () =>
    import("@/views/games/hidden-words/hidden-words").then(
      (module) => module.HiddenVocabularyGame,
    ),
  { loading: () => <GameLoading /> },
);
const SpellingBeeGame = dynamic(
  () =>
    import("@/views/games/spelling-bee/spelling-bee").then(
      (module) => module.SpellingBeeGame,
    ),
  { loading: () => <GameLoading /> },
);
const StrandsGame = dynamic(
  () =>
    import("@/views/games/strands/strands").then(
      (module) => module.StrandsGame,
    ),
  { loading: () => <GameLoading /> },
);
const SyntaxGame = dynamic(
  () =>
    import("@/views/games/the-grammar/the-grammar").then(
      (module) => module.SyntaxGame,
    ),
  { loading: () => <GameLoading /> },
);
const WordleGame = dynamic(
  () =>
    import("@/views/games/wordle/wordle").then((module) => module.WordleGame),
  { loading: () => <GameLoading /> },
);
const BrowserGame = dynamic(
  () =>
    import("@/views/games/browser/browser").then(
      (module) => module.BrowserGame,
    ),
  { loading: () => <GameLoading /> },
);
const ReadingRaceGame = dynamic(
  () =>
    import("@/views/games/processing-information/processing-information").then(
      (module) => module.ReadingRaceGame,
    ),
  { loading: () => <GameLoading /> },
);
const WordAssociationGame = dynamic(
  () =>
    import("@/views/games/word-association/word-association").then(
      (module) => module.WordAssociationGame,
    ),
  { loading: () => <GameLoading /> },
);

export default function GameRouter({
  game,
  turboPreview = false,
  assessment = false,
}: Readonly<{
  game: VocabularyGame | PracticeGame;
  turboPreview?: boolean;
  assessment?: boolean;
}>) {
  const { activeLevel, locale, session, ready } = useAccount();
  if (!ready)
    return (
      <AccountPending>
        <GameLoading />
      </AccountPending>
    );
  if ("title" in game)
    return (
      <PlayableGame
        key={JSON.stringify([session?.id, game.id, assessment])}
        game={game}
        assessment={assessment}
        turboPreview={false}
      />
    );

  const gameLocale = game.id === "word-association" ? "en" : locale;
  const localizedGame = localizeVocabularyGame(game, gameLocale);
  const isDeveloper = session?.role === "admin";
  const learnerLevel =
    session?.role === "student"
      ? (session.assignedGameLevels[game.id] ?? activeLevel)
      : activeLevel;
  if (!isDeveloper && !isGameAvailableAtLevel(game.id, learnerLevel)) {
    const firstLevel = getGameContentLevels(game.id)[0];
    return (
      <div className="relative min-h-[100svh]" lang={gameLocale}>
        <GameBackLink
          english={game.id === "word-association"}
          fullNavigation={game.id === "word-association"}
        />
        {game.id !== "word-association" && (
          <GameLevelPicker gameCode={game.id} />
        )}
        <GameNotice
          badge={`${localizedGame.category.toUpperCase()} · ${gameLocale === "es" ? "NIVEL BLOQUEADO" : "LEVEL LOCKED"}`}
          title={localizedGame.name}
        >
          <p>
            {gameLocale === "es" ? (
              <>
                Este juego comienza en <strong>{firstLevel}</strong>. Tu nivel
                activo es <strong>{learnerLevel}</strong>.
              </>
            ) : (
              <>
                This game begins at <strong>{firstLevel}</strong>. Your active
                level is <strong>{learnerLevel}</strong>.
              </>
            )}
          </p>
          <Link href="/games" className={layout.callToAction}>
            {gameLocale === "es"
              ? "Ver juegos disponibles"
              : "Browse Available Games"}
          </Link>
        </GameNotice>
      </div>
    );
  }
  return (
    <PlayableGame
      key={JSON.stringify([session?.id, game.id, isDeveloper && activeLevel])}
      game={localizedGame}
      turboPreview={turboPreview}
    />
  );
}

function PlayableGame({
  game,
  turboPreview,
  assessment = false,
}: Readonly<{
  game: VocabularyGame | PracticeGame;
  turboPreview: boolean;
  assessment?: boolean;
}>) {
  const { locale, openAuth, session } = useAccount();
  const isDeveloper = session?.role === "admin";
  const gameSession = useGameSession(
    game.id,
    !["word-association", "party-pop"].includes(game.id),
  );

  if (gameSession.loading) {
    return (
      <div className="relative min-h-[100svh]">
        <GameBackLink />
        <GameLoading />
      </div>
    );
  }

  if (!gameSession.allowed) {
    return (
      <div className="relative min-h-[100svh]">
        <GameBackLink />
        <GameNotice
          badge={
            locale === "es"
              ? session
                ? "LÍMITE DE SESIONES ALCANZADO"
                : "JUEGO GRATIS USADO"
              : session
                ? "SESSION LIMIT REACHED"
                : "FREE PLAY USED"
          }
          title={"title" in game ? game.title : game.name}
        >
          <p>
            {gameSession.error ||
              (locale === "es"
                ? "Alcanzaste el límite diario de esta sesión."
                : "Daily limit reached for this session.")}
          </p>
          {gameSession.onboardingRequired ? (
            <Link href="/onboarding" className={layout.callToAction}>
              {locale === "es" ? "COMPLETAR PERFIL" : "FINISH PROFILE"}
            </Link>
          ) : !session ? (
            <button
              onClick={openAuth}
              type="button"
              className={layout.callToAction}
            >
              {locale === "es"
                ? "INICIAR SESIÓN / CONTINUAR CON GOOGLE"
                : "SIGN IN / CONTINUE WITH GOOGLE"}
            </button>
          ) : null}
        </GameNotice>
      </div>
    );
  }

  if (game.id === "meteor-defense")
    return <MeteorDefense initialMode="en" catalog />;
  if (game.id === "word-blast") return <WordBlast catalog />;
  if (game.id === "dragop") return <Dragop catalog assessment={assessment} />;
  if (game.id === "hidden-words") return <HiddenVocabularyGame />;

  let gameView: React.ReactNode;
  switch (game.id) {
    case "party-pop":
      gameView = <PartyPopGame />;
      break;
    case "connections":
      gameView = <ConnectionsGame game={game} />;
      break;
    case "spelling-bee":
      gameView = <SpellingBeeGame game={game} />;
      break;
    case "wordle":
      gameView = <WordleGame game={game} />;
      break;
    case "strands":
      gameView = <StrandsGame game={game} />;
      break;
    case "deep-vocabulary":
      gameView = <DeepVocabularyGame game={game} />;
      break;
    case "the-grammar":
      gameView = <SyntaxGame game={game} />;
      break;
    case "browser":
      gameView = <BrowserGame game={game} />;
      break;
    case "processing-information":
      gameView = <ReadingRaceGame game={game} />;
      break;
    case "word-association":
      gameView = (
        <WordAssociationGame
          key={String(turboPreview)}
          turboPreview={turboPreview}
        />
      );
      break;
  }

  return (
    <div
      className="relative min-h-[100svh]"
      lang={game.id === "word-association" ? "en" : undefined}
      data-developer={isDeveloper || undefined}
      data-game-container
    >
      <GameBackLink
        dark={game.id !== "spelling-bee" && game.id !== "strands"}
        english={game.id === "word-association"}
        fullNavigation={game.id === "word-association"}
      />
      {game.id !== "word-association" && <GameLevelPicker gameCode={game.id} />}
      {gameView}
    </div>
  );
}

function GameNotice({
  badge,
  title,
  children,
}: Readonly<{ badge: string; title: string; children: ReactNode }>) {
  return (
    <main className={layout.statusPage}>
      <div className={layout.statusCard}>
        <span className={layout.statusBadge}>{badge}</span>
        <h1 className="text-3xl font-extrabold text-white">{title}</h1>
        <div className="text-[.95rem] leading-6 text-zinc-400 [&_strong]:text-amber-300">
          {children}
        </div>
      </div>
    </main>
  );
}
