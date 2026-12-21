export type AccountRole = "visitor" | "student" | "teacher" | "admin";
export type LearningLevel =
  "A1" | "A1+" | "A2" | "A2+" | "B1" | "B1+" | "B2" | "B2+";
export type AppSession = {
  id: string;
  displayName: string;
  firstName: string;
  email: string;
  role: AccountRole;
  level: LearningLevel;
  dailyPoints: number;
  totalPoints: number;
  avatarUrl: null;
  provider: "google" | "credentials";
  onboardingComplete: boolean;
  isMinor: boolean;
  hasClassAccess: boolean;
  classId: string | null;
  sessionsUsedToday: number;
  sessionsRemaining: number | null;
  assignedGameLevels: Partial<Record<string, LearningLevel>>;
  accessibleGameIds: string[];
  accessibleBookIds: string[];
};
export type OnboardingProfile = {
  firstName: string;
  lastName: string;
  username: string;
  dateOfBirth: string;
  email: string;
  studyDuration: string;
  learnedWhere: string;
  englishLevel: LearningLevel;
  skills: string[];
  promotionalEmails: boolean;
  acceptedTerms: boolean;
};
