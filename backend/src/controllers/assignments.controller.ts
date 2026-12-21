import { rows } from "../db/queries";
import * as Assignments from "../models/assignments/assignments.model";
import { requireAccount } from "../models/auth/session";

export async function assignmentData() {
  return Response.json(await Assignments.assignmentData());
}
export async function saveAssignment(r: Request) {
  return Response.json(await Assignments.saveAssignment(await r.json()));
}
export async function saveAssignmentGroup(r: Request) {
  return Response.json(await Assignments.saveGroup(await r.json()));
}
export async function studentAssignments() {
  return Response.json(await Assignments.studentAssignments());
}
