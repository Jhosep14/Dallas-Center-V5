import {
  handleGetAttempt,
  handlePatchAttempt,
} from "../../models/exams/attempt-handlers";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { attemptId } = await context.params;
  return handleGetAttempt(request, attemptId, true);
}

export async function PATCH(request: Request, context: RouteContext) {
  const { attemptId } = await context.params;
  return handlePatchAttempt(request, attemptId, true);
}
