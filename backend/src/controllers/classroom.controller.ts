import * as Classes from "../models/classes/classes.model";

export async function classroom(request: Request) {
  const cardsOnly = new URL(request.url).searchParams.get("view") === "cards";
  return Response.json({ groups: await Classes.classroom(cardsOnly) });
}
