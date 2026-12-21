import { testErrorResponse } from "../../models/exams/session";
import { createExtensionLink } from "../../models/exams/tab-tracking";

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  try {
    const { attemptId } = await context.params;
    return await createExtensionLink(request, attemptId);
  } catch (error) {
    return testErrorResponse(error);
  }
}
