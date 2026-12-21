import { getAppSession } from "../../models/auth/session";
import { examStatusRows } from "../../models/exams/attempts";
import { canAccessExam, exams } from "../../models/exams/exams";
import { getTestSession, testErrorResponse } from "../../models/exams/session";

export async function GET(request: Request) {
  try {
    const testSession = await getTestSession(request);
    const appSession = await getAppSession();
    const isTeacher =
      appSession?.role === "teacher" || appSession?.role === "admin";

    const visible = exams.filter(
      (exam) =>
        isTeacher ||
        (testSession && canAccessExam(exam.id, testSession.access_code)),
    );
    const examRows = await examStatusRows(
      visible,
      testSession?.id ?? null,
      isTeacher && appSession ? `teacher:${appSession.id}` : null,
    );

    return Response.json(
      {
        name: "Dallas Center Assessment",
        canEditExams: appSession?.role === "admin",
        serverTime: new Date().toISOString(),
        hasAccess: Boolean(testSession),
        studentName: testSession?.student_name ?? null,
        csrfToken: testSession?.csrf_token ?? null,
        isTeacher,
        exams: examRows,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}
