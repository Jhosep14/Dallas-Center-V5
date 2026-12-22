// Generated named operations from the backend route registry.
export const operations = [
  {
    path: "/api/auth/session",
    method: "GET",
    field: "readAuthSession",
  },
  {
    path: "/api/auth/login",
    method: "POST",
    field: "writeAuthLoginPost",
  },
  {
    path: "/api/auth/signup",
    method: "POST",
    field: "writeAuthSignupPost",
  },
  {
    path: "/api/auth/logout",
    method: "POST",
    field: "writeAuthLogoutPost",
  },
  {
    path: "/api/profile",
    method: "GET",
    field: "readProfile",
  },
  {
    path: "/api/profile",
    method: "PUT",
    field: "writeProfilePut",
  },
  {
    path: "/api/onboarding",
    method: "GET",
    field: "readOnboarding",
  },
  {
    path: "/api/onboarding",
    method: "POST",
    field: "writeOnboardingPost",
  },
  {
    path: "/api/settings/password",
    method: "POST",
    field: "writeSettingsPasswordPost",
  },
  {
    path: "/api/courses",
    method: "GET",
    field: "readCourses",
  },
  {
    path: "/api/books",
    method: "GET",
    field: "readBooks",
  },
  {
    path: "/api/classroom",
    method: "GET",
    field: "readClassroom",
  },
  {
    path: "/api/admin/reference",
    method: "GET",
    field: "readAdminReference",
  },
  {
    path: "/api/admin/classes",
    method: "POST",
    field: "writeAdminClassesPost",
  },
  {
    path: "/api/admin/enroll",
    method: "POST",
    field: "writeAdminEnrollPost",
  },
  {
    path: "/api/admin/schedule",
    method: "POST",
    field: "writeAdminSchedulePost",
  },
  {
    path: "/api/classwork",
    method: "GET",
    field: "readClasswork",
  },
  {
    path: "/api/classwork",
    method: "POST",
    field: "writeClassworkPost",
  },
  {
    path: "/api/classwork",
    method: "PATCH",
    field: "writeClassworkPatch",
  },
  {
    path: "/api/classwork/participate",
    method: "POST",
    field: "writeClassworkParticipatePost",
  },
  {
    path: "/api/users",
    method: "GET",
    field: "readUsers",
  },
  {
    path: "/api/users",
    method: "POST",
    field: "writeUsersPost",
  },
  {
    path: "/api/users",
    method: "PATCH",
    field: "writeUsersPatch",
  },
  {
    path: "/api/assignments",
    method: "GET",
    field: "readAssignments",
  },
  {
    path: "/api/game-assignments",
    method: "GET",
    field: "readGameAssignments",
  },
  {
    path: "/api/assignments",
    method: "POST",
    field: "writeAssignmentsPost",
  },
  {
    path: "/api/assignment-groups",
    method: "POST",
    field: "writeAssignmentGroupsPost",
  },
  { path: "/api/path", method: "GET", field: "readPath" },
  {
    path: "/api/path/activity",
    method: "GET",
    field: "readPathActivity",
  },
  {
    path: "/api/path/complete",
    method: "POST",
    field: "writePathCompletePost",
  },
  {
    path: "/api/usage/start",
    method: "POST",
    field: "writeUsageStartPost",
  },
  {
    path: "/api/progress",
    method: "POST",
    field: "writeProgressPost",
  },
  {
    path: "/api/progress",
    method: "GET",
    field: "readProgress",
  },
  {
    path: "/api/learning",
    method: "GET",
    field: "readLearning",
  },
  {
    path: "/api/learning/level",
    method: "POST",
    field: "writeLearningLevelPost",
  },
  {
    path: "/api/contact",
    method: "POST",
    field: "writeContactPost",
  },
  {
    path: "/api/capabilities",
    method: "GET",
    field: "readCapabilities",
  },
  {
    path: "/api/hidden-image-review",
    method: "GET",
    field: "readHiddenImageReview",
  },
  {
    path: "/api/hidden-image-review",
    method: "POST",
    field: "writeHiddenImageReviewPost",
  },
  {
    path: "/api/hidden-image-review",
    method: "PATCH",
    field: "writeHiddenImageReviewPatch",
  },
  {
    path: "/api/game-content",
    method: "GET",
    field: "readGameContent",
  },
  {
    path: "/api/browser-image-review",
    method: "GET",
    field: "readBrowserImageReview",
  },
  {
    path: "/api/browser-image-review",
    method: "POST",
    field: "writeBrowserImageReviewPost",
  },
  {
    path: "/api/browser-image-review",
    method: "PATCH",
    field: "writeBrowserImageReviewPatch",
  },
  {
    path: "/api/word-association/results",
    method: "POST",
    field: "writeWordAssociationResultsPost",
  },
  {
    path: "/api/word-association/turbo-preview",
    method: "GET",
    field: "readWordAssociationTurboPreview",
  },
  {
    path: "/api/word-association/turbo-preview",
    method: "POST",
    field: "writeWordAssociationTurboPreviewPost",
  },
  {
    path: "/api/word-association/topics",
    method: "GET",
    field: "readWordAssociationTopics",
  },
  {
    path: "/api/party-pop/round",
    method: "GET",
    field: "readPartyPopRound",
  },
  {
    path: "/api/test/access",
    method: "POST",
    field: "writeTestAccessPost",
  },
  {
    path: "/api/test/access",
    method: "DELETE",
    field: "writeTestAccessDelete",
  },
  {
    path: "/api/test/status",
    method: "GET",
    field: "readTestStatus",
  },
  {
    path: "/api/test/attempts",
    method: "POST",
    field: "writeTestAttemptsPost",
  },
  {
    path: "/api/test/teacher/attempts",
    method: "GET",
    field: "readTestTeacherAttempts",
  },
  {
    path: "/api/test/teacher/attempts",
    method: "DELETE",
    field: "writeTestTeacherAttemptsDelete",
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]",
    method: "GET",
    field: "readTestTeacherAttemptsAttemptId",
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]",
    method: "DELETE",
    field: "writeTestTeacherAttemptsAttemptIdDelete",
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/grade",
    method: "POST",
    field: "writeTestTeacherAttemptsAttemptIdGradePost",
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/grade",
    method: "PATCH",
    field: "writeTestTeacherAttemptsAttemptIdGradePatch",
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/speaking-timer",
    method: "POST",
    field: "writeTestTeacherAttemptsAttemptIdSpeakingTimerPost",
  },
  {
    path: "/api/test/teacher/attempts/[attemptId]/assets/[assetId]",
    method: "GET",
    field: "readTestTeacherAttemptsAttemptIdAssetsAssetId",
  },
  {
    path: "/api/test/attempts/[attemptId]",
    method: "GET",
    field: "readTestAttemptsAttemptId",
  },
  {
    path: "/api/test/attempts/[attemptId]",
    method: "PATCH",
    field: "writeTestAttemptsAttemptIdPatch",
  },
  {
    path: "/api/test/attempts/[attemptId]/extension",
    method: "POST",
    field: "writeTestAttemptsAttemptIdExtensionPost",
  },
  {
    path: "/api/test/attempts/[attemptId]/submit",
    method: "POST",
    field: "writeTestAttemptsAttemptIdSubmitPost",
  },
  {
    path: "/api/test/attempts/[attemptId]/activity",
    method: "POST",
    field: "writeTestAttemptsAttemptIdActivityPost",
  },
  {
    path: "/api/test/attempts/[attemptId]/assets/[assetId]",
    method: "GET",
    field: "readTestAttemptsAttemptIdAssetsAssetId",
  },
  {
    path: "/api/test/preview/attempts",
    method: "POST",
    field: "writeTestPreviewAttemptsPost",
  },
  {
    path: "/api/test/preview/attempts/[attemptId]",
    method: "GET",
    field: "readTestPreviewAttemptsAttemptId",
  },
  {
    path: "/api/test/preview/attempts/[attemptId]",
    method: "PATCH",
    field: "writeTestPreviewAttemptsAttemptIdPatch",
  },
  {
    path: "/api/test/preview/attempts/[attemptId]/submit",
    method: "POST",
    field: "writeTestPreviewAttemptsAttemptIdSubmitPost",
  },
  {
    path: "/api/test/preview/attempts/[attemptId]/assets/[assetId]",
    method: "GET",
    field: "readTestPreviewAttemptsAttemptIdAssetsAssetId",
  },
  {
    path: "/api/test/admin/exams/[examId]",
    method: "GET",
    field: "readTestAdminExamsExamId",
  },
  {
    path: "/api/test/admin/exams/[examId]",
    method: "PUT",
    field: "writeTestAdminExamsExamIdPut",
  },
  {
    path: "/api/test/admin/exams/[examId]/assets/[assetId]",
    method: "GET",
    field: "readTestAdminExamsExamIdAssetsAssetId",
  },
  {
    path: "/api/test/extension/activity",
    method: "POST",
    field: "writeTestExtensionActivityPost",
  },
  {
    path: "/api/developer/audit",
    method: "GET",
    field: "readDeveloperAudit",
  },
  {
    path: "/api/developer/strands-audit",
    method: "GET",
    field: "readDeveloperStrandsAudit",
  },
  {
    path: "/api/developer/users/[userId]/game-history",
    method: "GET",
    field: "readDeveloperUsersUserIdGameHistory",
  },
] as const;
