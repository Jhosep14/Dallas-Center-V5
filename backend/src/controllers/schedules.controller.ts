import * as Classes from "../models/classes/classes.model";

export async function schedule(r: Request) {
  return Response.json(await Classes.saveSchedule(await r.json()));
}
