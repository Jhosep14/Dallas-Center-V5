import * as Model from "../models/learning.model";
export async function learning() {
  return Response.json(await Model.learning());
}
export async function learnerLevel(request: Request) {
  return Response.json(await Model.learnerLevel(await request.json()));
}
