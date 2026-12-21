import { requireDeveloper } from "../../models/auth/session";
import { examAssetResponse } from "../../models/exams/attempt-handlers";
import { findExam } from "../../models/exams/exams";
import { failTest, testErrorResponse } from "../../models/exams/session";

export async function GET(
  request: Request,
  context: { params: Promise<{ examId: string; assetId: string }> },
) {
  try {
    if (!(await requireDeveloper()))
      failTest(403, "ADMIN_REQUIRED", "An administrator account is required.");
    const { examId, assetId } = await context.params;
    const asset = findExam(examId)?.assets.find((item) => item.id === assetId);
    if (!asset)
      failTest(404, "ASSET_NOT_FOUND", "This exam asset was not found.");
    return await examAssetResponse(request, asset.filename);
  } catch (error) {
    return testErrorResponse(error);
  }
}
