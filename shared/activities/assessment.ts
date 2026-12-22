type Title = { en: string; es: string };
export type AssessmentUnit<Level extends string = string> = {
  level: Level;
  number: number;
  name: string;
  activities: {
    skill: "speaking" | "listening";
    title: string;
    description: Title;
    href: string;
    image: string;
    portrait?: string;
  }[];
};
