import { handleGetAttemptAsset } from "../../models/exams/attempt-handlers";

type RouteContext = { params: Promise<{ attemptId: string; assetId: string }> };

export async function GET(request: Request, context: RouteContext) {
  const { attemptId, assetId } = await context.params;
  return handleGetAttemptAsset(request, attemptId, assetId, "preview");
}
