import * as Path from "../models/path/path.model";

export async function path(request: Request) {
  const level = new URL(request.url).searchParams.get("level");
  return Response.json(await Path.readPath(level));
}
export async function activity(request: Request) {
  const id = new URL(request.url).searchParams.get("id");
  return Response.json(await Path.readActivity(id));
}
export async function complete(request: Request) {
  return Response.json(await Path.completeActivity(await request.json()));
}
