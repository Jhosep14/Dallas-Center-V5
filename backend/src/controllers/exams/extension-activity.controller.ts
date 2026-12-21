import { testErrorResponse } from "../../models/exams/session";
import { recordExtensionActivity } from "../../models/exams/tab-tracking";

export async function POST(request: Request) {
  try {
    return await recordExtensionActivity(request);
  } catch (error) {
    return testErrorResponse(error);
  }
}
