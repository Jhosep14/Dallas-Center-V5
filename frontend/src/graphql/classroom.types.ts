// Fields consumed by the classroom, course and staff views.
export type Person = { id: string; first_name: string; last_name: string };

export type Meeting = {
  id: string;
  weekday: number;
  start_time: string;
  end_time: string;
};

type Group = { id: string; name: string; level: string };

export type ClassroomCard = Group & {
  period: string;
  latest: { unit: string; title: string } | null;
};

export type Course = Group & {
  code: string;
  start_date: string;
  end_date: string;
  monthly_price: number;
  teacher: string;
  schedule: Meeting[];
};

type ClassworkItem = {
  id: string;
  title: string;
  kind: "post" | "material" | "link" | "video";
  message: string;
  url: string | null;
  file_key: string | null;
  file_name: string | null;
  replies: (Person & { message: string })[];
  submissions: (Person & {
    file_name: string | null;
    url: string | null;
    submitted_at: string;
  })[];
};

export type Classwork = {
  group: (Group & { code: string; period?: string }) | null;
  canPublish: boolean;
  units: { id: string; title: string; items: ClassworkItem[] }[];
};
