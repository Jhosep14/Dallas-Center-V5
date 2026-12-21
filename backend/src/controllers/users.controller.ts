import * as Users from "../models/users.model";

export async function users() {
  return Response.json({ users: await Users.listUsers() });
}
export async function createUser(r: Request) {
  return Response.json(await Users.register(await r.json(), true));
}
export async function updateUser(r: Request) {
  return Response.json(await Users.updateAccount(await r.json()));
}
