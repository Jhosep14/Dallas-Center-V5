import type { AccountRole } from "@/graphql/types";
import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";

export type DeveloperTabId =
  | "users"
  | "assignments"
  | "groups"
  | "codes"
  | "content"
  | "hidden-images"
  | "strands"
  | "access"
  | "audit";

export type StrandsAuditIssue = { code: string; message: string };
export type StrandsAuditSet = {
  id: string;
  level: ProgressionLevel;
  block: number;
  theme: string;
  generatorVersion: string;
  grid: string[][];
  paths: Array<{
    kind: "theme" | "spangram";
    word: string;
    coords: [number, number][];
  }>;
  passed: boolean;
  coverage: number;
  fillerCells: number;
  alternatePathWords: string[];
  sourceDecoys: string[];
  issues: StrandsAuditIssue[];
};
export type StrandsAuditPayload = {
  generatorVersion: string;
  summaries: Array<{
    level: ProgressionLevel;
    total: number;
    passed: number;
    failed: number;
    averageCoverage: number;
    averageFiller: number;
  }>;
  sets: StrandsAuditSet[];
};

export type UserRecord = {
  id: string;
  email: string;
  role: AccountRole;
  account_status: "active" | "suspended";
  profile_complete: number;
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  avatar_url: string | null;
  date_of_birth: string | null;
  is_minor: number;
  english_level: ProgressionLevel;
  class_code_id: string | null;
  class_code: string | null;
  daily_completed_games: number;
  daily_points: number;
  completed_games: number;
  total_points: number;
  created_at: string;
};

export type StudentGroupRecord = {
  id: string;
  name: string;
  kind: "custom" | "class_code";
  code?: string;
  member_count: number;
  user_ids?: string[];
};

export type GameHistoryRecord = {
  id: string;
  game_code: string;
  playable_level: ProgressionLevel;
  block: number;
  set_id: string;
  score: number;
  max_score: number;
  points: number;
  attempted_at: string;
};

export type GameAssignmentRecord = {
  id: string;
  user_id: string;
  game_code: string;
  playable_level: ProgressionLevel;
  required_sets: number;
  completed_sets: number;
  remaining_sets: number;
  lifetime_completed_sets: number;
  on_hold: boolean;
  learner_email: string;
  learner_name: string | null;
  assigned_by_email: string | null;
  assigned_at: string;
  updated_at: string;
};

export type CodeRecord = {
  id: string;
  code: string;
  maximum_level: ProgressionLevel;
  status: "active" | "disabled";
  expires_at: string | null;
  owner_email: string | null;
  created_by_email: string | null;
  assigned_users_count: number;
  created_at: string;
};

export type ContentRecord = {
  content_type: "game" | "book";
  content_key: string;
  minimum_level: ProgressionLevel;
  enabled: number;
  updated_at: string;
};

export type AuditRecord = {
  id: string;
  action: string;
  target_type: string;
  target_id: string;
  details_json: string;
  created_at: string;
  actor_email: string | null;
  actor_role: string | null;
};
