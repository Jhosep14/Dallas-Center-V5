import type { Scenario } from "./introductions";
export type Profile = {
  id: string;
  portrait: number;
  name: string;
  mood: string;
  origin: string;
  home: string;
  nationality: string;
  city: string;
  job: string;
  phone: string;
};
export type Detail = Exclude<keyof Profile, "id" | "portrait">;
export type RoleGroup = "male" | "female" | "any";
export type Brief = {
  level: string;
  unit: number;
  skill: string;
  title: string;
  situation: string;
  objectives: { title: string; text: string; goals: string[] }[];
  note: string;
  action: string;
};
export const fields = {
  name: "Name",
  mood: "Feeling",
  origin: "From",
  home: "Lives in",
  nationality: "Nationality",
  city: "City",
  job: "Job",
  phone: "Phone",
} satisfies Record<Detail, string>;

export type RolePlay = Scenario & {
  profile: Profile;
  brief: Brief;
};
