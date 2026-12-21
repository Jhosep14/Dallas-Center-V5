import { handleGetAttemptAsset } from "../../models/exams/attempt-handlers";
import { requireManagedAttempt } from "../../models/exams/session";

type RouteContext = { params: Promise<{ attemptId: string; assetId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { attemptId, assetId } = await context.params;
  await requireManagedAttempt(attemptId);
  return handleGetAttemptAsset(request, attemptId, assetId, "teacher");
}
