import { handleCreateAttempt } from "../../models/exams/attempt-handlers";

export async function POST(request: Request) {
  return handleCreateAttempt(request, false);
}
