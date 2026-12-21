import * as Model from "../models/contact.model";
export async function contact(request: Request) {
  return Response.json(await Model.contact(await request.json()));
}
