import { notFound } from "next/navigation";
import GameRouter from "@/views/games/play/play";
import { practiceGames } from "@/views/games/data/games-data";
import { vocabularyGames } from "@/views/games/shared/vocabulary/vocabulary.data";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const practice = practiceGames.find((game) => game.id === gameId);
  return practice ? { title: `${practice.title} · A1 | Dallas Center` } : {};
}

export default async function Page({
  params,
}: {
  params: Promise<{ gameId: string }>;
}) {
  const { gameId } = await params;
  const game =
    practiceGames.find((g) => g.id === gameId) ??
    vocabularyGames.find((g) => g.id === gameId);
  if (!game) notFound();
  return <GameRouter game={game} />;
}
