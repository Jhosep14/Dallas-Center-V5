import type { ServerExam } from "./exam-content";

export const b22026WritingExam: ServerExam = {
  id: "b22026-writing",
  accessCode: "B22026",
  title: "B2 Writing",
  description:
    "Write an essay about fashion in 140–190 words. Your teacher will mark it out of 10.",
  section: "Writing",
  level: "B2 First",
  durationMinutes: 20,
  itemCount: 1,
  available: true,
  source:
    "Teacher-supplied B22026 Writing essay question, transcribed as HTML.",
  timingNote:
    "20 minutes for this essay. The teacher can adjust the limit in Edit exams.",
  assets: [],
  questions: [
    {
      id: "b22026-writing-essay",
      type: "long-text",
      section: "Writing",
      part: 1,
      prompt: "It’s important to wear the latest fashions. Do you agree?",
      instruction:
        "You must answer this question. Write your answer in 140–190 words in an appropriate style.\n\nIn your English class you have been talking about fashion. Now, your English teacher has asked you to write an essay.\n\nWrite an essay using all the notes and give reasons for your point of view.",
      writingNotes: ["cost", "your image", "…………………… (your own idea)"],
      minWords: 140,
      maxWords: 190,
      maxLength: 10000,
      placeholder: "Write your essay here…",
      points: 10,
      manualReview: true,
    },
  ],
};
