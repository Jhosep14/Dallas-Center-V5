import type { ServerExam } from "./exam-content";
import type { QuestionOption } from "./types";

const choices: QuestionOption[] = [
  { id: "A", label: "a move in the right direction" },
  { id: "B", label: "the consequences of breaking the law" },
  { id: "C", label: "the need to educate the public" },
  { id: "D", label: "a lack of open spaces to cycle in" },
  { id: "E", label: "the problem of pollution" },
  { id: "F", label: "a feeling of freedom" },
  { id: "G", label: "the dangers of not being visible to drivers" },
  { id: "H", label: "the intolerance of other road users" },
];

// The separate summer-jobs image contains only an introduction. Its questions,
// choices, answer key and recording must be supplied before that task is added.
export const b22026ListeningExam: ServerExam = {
  id: "b22026-listening",
  accessCode: "B22026",
  title: "B2 Listening",
  description:
    "Part 3 multiple matching: cycling in the city. Match five speakers to choices A–H. Automatically marked.",
  section: "Listening",
  level: "B2 First",
  durationMinutes: 10,
  itemCount: 5,
  available: true,
  source:
    "Teacher-supplied cycling-in-the-city question, answer key and Track 8.2 recording.",
  timingNote:
    "10 minutes for this selected Listening task. The teacher can adjust the limit in Edit exams.",
  assets: [
    {
      id: "b22026-listening-cycling-audio",
      filename: "b22026-listening-cycling.mp3",
      kind: "audio",
      contentType: "audio/mpeg",
      label: "Cycling in the city · Track 8.2",
      durationSeconds: 220.826833,
    },
  ],
  questions: ["C", "F", "A", "H", "E"].map((correctAnswer, index) => ({
    id: `b22026-listening-cycling-${index + 1}`,
    type: "single",
    section: "Listening",
    part: 3,
    prompt: `Speaker ${index + 1}`,
    instruction:
      "You will hear five different people speaking on the subject of cycling in the city.\nFor questions 1–5, choose from the list (A–H) what each speaker is talking about.\nUse the letters only once. There are three extra letters which you do not need to use.",
    listening: { groupId: "cycling-in-the-city", number: index + 1 },
    options: choices,
    points: 1,
    correctAnswer,
    assetIds: ["b22026-listening-cycling-audio"],
  })),
};
