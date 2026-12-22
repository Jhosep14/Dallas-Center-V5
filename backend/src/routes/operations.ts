import * as m9 from "../controllers/assignments.controller";
import * as m0 from "../controllers/auth.controller";
import * as m4 from "../controllers/books.controller";
import * as m15 from "../controllers/browser-image-review.controller";
import * as m5 from "../controllers/classroom.controller";
import * as m7 from "../controllers/classwork.controller";
import * as m12 from "../controllers/contact.controller";
import * as m3 from "../controllers/courses.controller";
import * as m40 from "../controllers/developer-audit.controller";
import * as m41 from "../controllers/developer-strands-audit.controller";
import * as m42 from "../controllers/developer-users-userId-game-history.controller";
import * as m20 from "../controllers/exams/access.controller";
import * as m38 from "../controllers/exams/admin-exams-examId-assets-assetId.controller";
import * as m37 from "../controllers/exams/admin-exams-examId.controller";
import * as m31 from "../controllers/exams/attempts-attemptId-activity.controller";
import * as m32 from "../controllers/exams/attempts-attemptId-assets-assetId.controller";
import * as m29 from "../controllers/exams/attempts-attemptId-extension.controller";
import * as m30 from "../controllers/exams/attempts-attemptId-submit.controller";
import * as m28 from "../controllers/exams/attempts-attemptId.controller";
import * as m22 from "../controllers/exams/attempts.controller";
import * as m39 from "../controllers/exams/extension-activity.controller";
import * as m36 from "../controllers/exams/preview-attempts-attemptId-assets-assetId.controller";
import * as m35 from "../controllers/exams/preview-attempts-attemptId-submit.controller";
import * as m34 from "../controllers/exams/preview-attempts-attemptId.controller";
import * as m33 from "../controllers/exams/preview-attempts.controller";
import * as m21 from "../controllers/exams/status.controller";
import * as m27 from "../controllers/exams/teacher-attempts-attemptId-assets-assetId.controller";
import * as m25 from "../controllers/exams/teacher-attempts-attemptId-grade.controller";
import * as m26 from "../controllers/exams/teacher-attempts-attemptId-speaking-timer.controller";
import * as m24 from "../controllers/exams/teacher-attempts-attemptId.controller";
import * as m23 from "../controllers/exams/teacher-attempts.controller";
import * as m14 from "../controllers/game-content.controller";
import * as m10 from "../controllers/games.controller";
import * as m13 from "../controllers/hidden-image-review.controller";
import * as m11 from "../controllers/learning.controller";
import * as m2 from "../controllers/onboarding.controller";
import * as m19 from "../controllers/party-pop-round.controller";
import * as m43 from "../controllers/path.controller";
import * as m6 from "../controllers/schedules.controller";
import * as m1 from "../controllers/settings.controller";
import * as m8 from "../controllers/users.controller";
import * as m16 from "../controllers/word-association-results.controller";
import * as m18 from "../controllers/word-association-topics.controller";
import * as m17 from "../controllers/word-association-turbo-preview.controller";
export const operations = [
  {
    path: "/api/auth/session",
    method: "GET",
    field: "readAuthSession",
    handler: m0.session,
  },
  {
    path: "/api/auth/login",
    method: "POST",
    field: "writeAuthLoginPost",
    handler: m0.login,
  },
  {
    path: "/api/auth/signup",
    method: "POST",
    field: "writeAuthSignupPost",
    handler: m0.signup,
  },
  {
    path: "/api/auth/logout",
    method: "POST",
    field: "writeAuthLogoutPost",
    handler: m0.logout,
  },
  {
    path: "/api/profile",
    method: "GET",
    field: "readProfile",
    handler: m1.profile,
  },
  {
    path: "/api/profile",
    method: "PUT",
    field: "writeProfilePut",
    handler: m1.saveProfile,
  },
  {
    path: "/api/onboarding",
    method: "GET",
    field: "readOnboarding",
    handler: m1.profile,
  },
  {
    path: "/api/onboarding",
    method: "POST",
    field: "writeOnboardingPost",
    handler: m2.onboarding,
  },
  {
    path: "/api/settings/password",
    method: "POST",
    field: "writeSettingsPasswordPost",
    handler: m1.password,
  },
  {
    path: "/api/courses",
    method: "GET",
    field: "readCourses",
    handler: m3.courses,
  },
  { path: "/api/books", method: "GET", field: "readBooks", handler: m4.books },
  {
    path: "/api/classroom",
    method: "GET",
    field: "readClassroom",
    handler: m5.classroom,
  },
  {
    path: "/api/admin/reference",
    method: "GET",
    field: "readAdminReference",
    handler: m3.classReference,
  },
  {
    path: "/api/admin/classes",
    method: "POST",
    field: "writeAdminClassesPost",
    handler: m3.saveClass,
  },
  {
    path: "/api/admin/enroll",
    method: "POST",
    field: "writeAdminEnrollPost",
    handler: m3.enroll,
  },
  {
    path: "/api/admin/schedule",
    method: "POST",
    field: "writeAdminSchedulePost",
    handler: m6.schedule,
  },
  {
    path: "/api/classwork",
    method: "GET",
    field: "readClasswork",
    handler: m7.work,
  },
  {
    path: "/api/classwork",
    method: "POST",
    field: "writeClassworkPost",
    handler: m7.saveWork,
  },
  {
    path: "/api/classwork",
    method: "PATCH",
    field: "writeClassworkPatch",
    handler: m7.editWork,
  },
  {
    path: "/api/classwork/participate",
    method: "POST",
    field: "writeClassworkParticipatePost",
    handler: m7.studentPost,
  },
  { path: "/api/users", method: "GET", field: "readUsers", handler: m8.users },
  {
    path: "/api/users",
    method: "POST",
    field: "writeUsersPost",
    handler: m8.createUser,
  },
  {
    path: "/api/users",
    method: "PATCH",
    field: "writeUsersPatch",
    handler: m8.updateUser,
  },
  {
    path: "/api/assignments",
    method: "GET",
    field: "readAssignments",
    handler: m9.assignmentData,
  },
  {
    path: "/api/game-assignments",
    method: "GET",
    field: "readGameAssignments",
    handler: m9.studentAssignments,
  },
  {
    path: "/api/assignments",
    method: "POST",
    field: "writeAssignmentsPost",
    handler: m9.saveAssignment,
  },
  {
    path: "/api/assignment-groups",
    method: "POST",
    field: "writeAssignmentGroupsPost",
    handler: m9.saveAssignmentGroup,
  },
  { path: "/api/path", method: "GET", field: "readPath", handler: m43.path },
  {
    path: "/api/path/activity",
    method: "GET",
    field: "readPathActivity",
    handler: m43.activity,
  },
  {
    path: "/api/path/complete",
    method: "POST",
    field: "writePathCompletePost",
    handler: m43.complete,
  },
  {
    path: "/api/usage/start",
    method: "POST",
    field: "writeUsageStartPost",
    handler: m10.usage,
  },
  {
    path: "/api/progress",
    method: "POST",
    field: "writeProgressPost",
    handler: m10.progress,
  },
  {
    path: "/api/progress",
    method: "GET",
    field: "readProgress",
    handler: m10.readProgress,
  },
  {
    path: "/api/learning",
    method: "GET",
    field: "readLearning",
    handler: m11.learning,
  },
  {
    path: "/api/learning/level",
    method: "POST",
    field: "writeLearningLevelPost",
    handler: m11.learnerLevel,
  },
  {
    path: "/api/contact",
    method: "POST",
    field: "writeContactPost",
    handler: m12.contact,
  },
  {
    path: "/api/capabilities",
    method: "GET",
    field: "readCapabilities",
    handler: m0.capabilities,
  },
  {
    path: "/api/hidden-image-review",
    method: "GET",
    field: "readHiddenImageReview",
    handler: m13.GET,
  },
  {
    path: "/api/hidden-image-review",
    method: "POST",
    field: "writeHiddenImageReviewPost",
    handler: m13.POST,
  },
  {
    path: "/api/hidden-image-review",
    method: "PATCH",
    field: "writeHiddenImageReviewPatch",
    handler: m13.PATCH,
  },
  {
    path: "/api/game-content",
    method: "GET",
    field: "readGameContent",
    handler: m14.GET,
  },
  {
    path: "/api/browser-image-review",
    method: "GET",
    field: "readBrowserImageReview",
    handler: m15.GET,
  },
  {
    path: "/api/browser-image-review",
    method: "POST",
    field: "writeBrowserImageReviewPost",
    handler: m15.POST,
  },
  {
    path: "/api/browser-image-review",
    method: "PATCH",
    field: "writeBrowserImageReviewPatch",
    handler: m15.PATCH,
  },
  {
    path: "/api/word-association/results",
    method: "POST",
    field: "writeWordAssociationResultsPost",
    handler: m16.POST,
  },
  {
    path: "/api/word-association/turbo-preview",
    method: "GET",
    field: "readWordAssociationTurboPreview",
    handler: m17.GET,
  },
  {
    path: "/api/word-association/turbo-preview",
    method: "POST",
    field: "writeWordAssociationTurboPreviewPost",
    handler: m17.POST,
  },
  {
    path: "/api/word-association/topics",
    method: "GET",
    field: "readWordAssociationTopics",
    handler: m18.GET,
  },
  {
    path: "/api/party-pop/round",
    method: "GET",
    field: "readPartyPopRound",
    handler: m19.GET,
  },
  {
    path: "/api/test/access",
    method: "POST",
    field: "writeTestAccessPost",
    handler: m20.POST,
  },
  {
    path: "/api/test/access",
    method: "DELETE",
    field: "writeTestAccessDelete",
    handler: m20.DELETE,
  },
  {
    path: "/api/test/status",
    method: "GET",
    field: "readTestStatus",
    handler: m21.GET,
  },
  {
    path: "/api/test/attempts",
    method: "POST",
    field: "writeTestAttemptsPost",
    handler: m22.POST,
  },
  {
    path: "/api/test/teacher/attempts",
    method: "GET",
    field: "readTestTeacherAttempts",
    handler: m23.GET,
  },
  {
    path: "/api/test/teacher/attempts",
    method: "DELETE",
    field: "writeTestTeacherAttemptsDelete",
    handler: m23.DELETE,
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]",
    method: "GET",
    field: "readTestTeacherAttemptsAttemptId",
    handler: m24.GET,
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]",
    method: "DELETE",
    field: "writeTestTeacherAttemptsAttemptIdDelete",
    handler: m24.DELETE,
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/grade",
    method: "POST",
    field: "writeTestTeacherAttemptsAttemptIdGradePost",
    handler: m25.POST,
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/grade",
    method: "PATCH",
    field: "writeTestTeacherAttemptsAttemptIdGradePatch",
    handler: m25.PATCH,
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/speaking-timer",
    method: "POST",
    field: "writeTestTeacherAttemptsAttemptIdSpeakingTimerPost",
    handler: m26.POST,
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/assets/[assetId]",
    method: "GET",
    field: "readTestTeacherAttemptsAttemptIdAssetsAssetId",
    handler: m27.GET,
  },
  {
    path: "/api/test/attempts/[attemptId]",
    method: "GET",
    field: "readTestAttemptsAttemptId",
    handler: m28.GET,
  },
  {
    path: "/api/test/attempts/[attemptId]",
    method: "PATCH",
    field: "writeTestAttemptsAttemptIdPatch",
    handler: m28.PATCH,
  },
  {
    path: "/api/test/attempts/[attemptId]/extension",
    method: "POST",
    field: "writeTestAttemptsAttemptIdExtensionPost",
    handler: m29.POST,
  },
  {
    path: "/api/test/attempts/[attemptId]/submit",
    method: "POST",
    field: "writeTestAttemptsAttemptIdSubmitPost",
    handler: m30.POST,
  },
  {
    path: "/api/test/attempts/[attemptId]/activity",
    method: "POST",
    field: "writeTestAttemptsAttemptIdActivityPost",
    handler: m31.POST,
  },
  {
    path: "/api/test/attempts/[attemptId]/assets/[assetId]",
    method: "GET",
    field: "readTestAttemptsAttemptIdAssetsAssetId",
    handler: m32.GET,
  },
  {
    path: "/api/test/preview/attempts",
    method: "POST",
    field: "writeTestPreviewAttemptsPost",
    handler: m33.POST,
  },
  {
    path: "/api/test/preview/attempts/[attemptId]",
    method: "GET",
    field: "readTestPreviewAttemptsAttemptId",
    handler: m34.GET,
  },
  {
    path: "/api/test/preview/attempts/[attemptId]",
    method: "PATCH",
    field: "writeTestPreviewAttemptsAttemptIdPatch",
    handler: m34.PATCH,
  },
  {
    path: "/api/test/preview/attempts/[attemptId]/submit",
    method: "POST",
    field: "writeTestPreviewAttemptsAttemptIdSubmitPost",
    handler: m35.POST,
  },
  {
    path: "/api/test/preview/attempts/[attemptId]/assets/[assetId]",
    method: "GET",
    field: "readTestPreviewAttemptsAttemptIdAssetsAssetId",
    handler: m36.GET,
  },
  {
    path: "/api/test/admin/exams/[examId]",
    method: "GET",
    field: "readTestAdminExamsExamId",
    handler: m37.GET,
  },
  {
    path: "/api/test/admin/exams/[examId]",
    method: "PUT",
    field: "writeTestAdminExamsExamIdPut",
    handler: m37.PUT,
  },
  {
    path: "/api/test/admin/exams/[examId]/assets/[assetId]",
    method: "GET",
    field: "readTestAdminExamsExamIdAssetsAssetId",
    handler: m38.GET,
  },
  {
    path: "/api/test/extension/activity",
    method: "POST",
    field: "writeTestExtensionActivityPost",
    handler: m39.POST,
  },
  {
    path: "/api/developer/audit",
    method: "GET",
    field: "readDeveloperAudit",
    handler: m40.GET,
  },
  {
    path: "/api/developer/strands-audit",
    method: "GET",
    field: "readDeveloperStrandsAudit",
    handler: m41.GET,
  },
  {
    path: "/api/developer/users/[userId]/game-history",
    method: "GET",
    field: "readDeveloperUsersUserIdGameHistory",
    handler: m42.GET,
  },
];
