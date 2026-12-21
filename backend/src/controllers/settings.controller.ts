import * as Users from "../models/users.model";

export async function profile() {
  return Response.json({ profile: await Users.readProfile() });
}
export async function saveProfile(r: Request) {
  return Response.json({ profile: await Users.saveProfile(await r.json()) });
}
export async function password(r: Request) {
  return Response.json(await Users.changePassword(await r.json()));
}
