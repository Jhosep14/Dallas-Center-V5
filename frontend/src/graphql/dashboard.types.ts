import type { Course, Person } from "./classroom.types";
import type { AccountRole } from "./types";

export type StaffGroup = Course & { students: Person[]; book_title: string };

export type DirectoryAccount = Person & {
  email: string;
  account_status: string;
  role: AccountRole;
  date_of_birth: string | null;
  class_id: string | null;
  english_level: string;
};

export type ClassOptions = {
  periods: { id: string; label: string }[];
  books: { id: string; title: string }[];
  teachers: Person[];
};

export type AssignmentData = {
  users: Person[];
  groups: { id: string; name: string; members: { user_id: string }[] }[];
  assignments: (Person & {
    game_code: string;
    playable_level: string;
    required_sets: number;
    status: string;
  })[];
};

export type LearningResult = {
  id: string;
  user_id: string;
  game_code: string;
  playable_level: string;
  score: number;
  max_score: number;
  attempted_at: string;
};
