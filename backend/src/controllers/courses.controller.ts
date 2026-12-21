import * as Classes from "../models/classes/classes.model";

export async function courses(r: Request) {
  return Response.json({
    courses: await Classes.courses(
      Object.fromEntries(new URL(r.url).searchParams),
    ),
  });
}
export async function classReference() {
  return Response.json(await Classes.classReference());
}
export async function saveClass(r: Request) {
  return Response.json(await Classes.saveClass(await r.json()));
}
export async function enroll(r: Request) {
  return Response.json(await Classes.enroll(await r.json()));
}
