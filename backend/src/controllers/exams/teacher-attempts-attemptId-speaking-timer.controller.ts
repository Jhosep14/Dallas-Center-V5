import { getDatabase } from "../../db/client";
import {
  checkTestMutation,
  requireManagedAttempt,
  requireTeacherOrDeveloper,
  testErrorResponse,
} from "../../models/exams/session";
import { startSpeakingTimer } from "../../models/exams/speaking-timer";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    await requireTeacherOrDeveloper();
    checkTestMutation(request);
    const { attemptId } = await context.params;
    await requireManagedAttempt(attemptId);
    const timer = await startSpeakingTimer(await getDatabase(), attemptId);
    return Response.json(timer, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return testErrorResponse(error);
  }
}
