import { handleSubmitAttempt } from "../../models/exams/attempt-handlers";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function POST(request: Request, context: RouteContext) {
  const { attemptId } = await context.params;
  return handleSubmitAttempt(request, attemptId, false);
}
