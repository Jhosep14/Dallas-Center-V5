import * as Work from "../models/classwork/classwork.model";

export async function work(r: Request) {
  return Response.json(
    await Work.panel(new URL(r.url).searchParams.get("classId") || ""),
  );
}
export async function saveWork(r: Request) {
  return Response.json(await Work.saveWork(await r.json()));
}
export async function editWork(r: Request) {
  return Response.json(await Work.editWork(await r.json()));
}
export async function studentPost(r: Request) {
  return Response.json(await Work.studentPost(await r.json()));
}
