import GameRouter from "@/views/games/play/play";
import { practiceGames } from "@/views/games/data/games-data";

export const metadata = { title: "DRAGOP · A1 Unit 2 | Dallas Center" };

export default function Page() {
  const game = practiceGames.find((game) => game.id === "dragop")!;
  return <GameRouter game={game} assessment />;
}
