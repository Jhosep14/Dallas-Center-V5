import { rows } from "../db/queries";
import { requireAccount } from "./auth/session";
export async function books() {
  const s = await requireAccount();
  return {
    books: (
      await rows<any>(
        "SELECT id,title,series,type,level FROM books ORDER BY title",
      )
    )
      .filter((b) => s.accessibleBookIds.includes(b.id))
      .map((b) => ({
        ...b,
        seriesLabel:
          (
            {
              gateways: "Gateways",
              readyfor: "Ready For",
              "cambridge-preparation": "Cambridge Preparation",
              voices: "Voices",
            } as Record<string, string>
          )[b.series] || b.series,
      })),
  };
}
