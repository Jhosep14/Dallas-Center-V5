import * as Model from "../models/books.model";
export async function books() {
  return Response.json(await Model.books());
}
