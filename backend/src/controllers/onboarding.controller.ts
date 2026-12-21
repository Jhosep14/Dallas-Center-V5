import * as Users from "../models/users.model";

export async function onboarding(r: Request) {
  return Response.json({
    profile: await Users.saveProfile(await r.json(), true),
  });
}
