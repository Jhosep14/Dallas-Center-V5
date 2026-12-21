import type { ServerExam } from "./exam-content";

export const b22026SpeakingExam: ServerExam = {
  id: "b22026-speaking",
  accessCode: "B22026",
  title: "B2 Speaking",
  description:
    "Compare one assigned pair of photographs. Your teacher starts the one-minute timer.",
  section: "Speaking",
  level: "B2 First",
  durationMinutes: 1,
  itemCount: 1,
  available: true,
  source: "Five teacher-supplied Speaking picture pairs for B22026.",
  timingNote:
    "The one-minute timer starts only when a teacher or administrator presses Play.",
  assets: [],
  speakingPairs: [
    {
      id: "learning-environments",
      prompt: "What do you think about these two learning environments?",
      asset: {
        id: "speaking-learning-environments",
        filename: "b22026-speaking-learning-environments.png",
        kind: "image",
        contentType: "image/png",
        label:
          "Picture 1: students working in a classroom. Picture 2: children learning outdoors with a teacher among recyclable containers.",
      },
    },
    {
      id: "special-moments",
      prompt: "What makes these moments special for these people?",
      asset: {
        id: "speaking-special-moments",
        filename: "b22026-speaking-special-moments.png",
        kind: "image",
        contentType: "image/png",
        label:
          "Picture 1: a basketball player celebrating with a trophy. Picture 2: two parents holding their baby.",
      },
    },
    {
      id: "shopping",
      prompt: "What are the advantages of shopping in each place?",
      asset: {
        id: "speaking-shopping",
        filename: "b22026-speaking-shopping.png",
        kind: "image",
        contentType: "image/png",
        label:
          "Picture 1: two shoppers choosing fruit at an outdoor market. Picture 2: people shopping with trolleys inside a supermarket.",
      },
    },
    {
      id: "climates",
      prompt: "What would it be like to live in each of these climates?",
      asset: {
        id: "speaking-climates",
        filename: "b22026-speaking-climates.png",
        kind: "image",
        contentType: "image/png",
        label:
          "Picture 1: people, tents and camels in a dry desert. Picture 2: a thatched cottage surrounded by a green garden and countryside.",
      },
    },
    {
      id: "holidays",
      prompt: "Why have the people chosen these different types of holiday?",
      asset: {
        id: "speaking-holidays",
        filename: "b22026-speaking-holidays.png",
        kind: "image",
        contentType: "image/png",
        label:
          "Picture 1: tourists visiting the Sphinx in Egypt. Picture 2: a person reading in a hammock beside a mountain lake.",
      },
    },
  ],
  questions: [
    {
      id: "b22026-speaking-comparison",
      type: "speaking",
      section: "Speaking",
      part: 2,
      prompt: "Compare the two photographs and answer the question.",
      instruction:
        "Compare both photographs and answer the question aloud. Wait for your teacher to start the one-minute timer.",
      points: 0,
    },
  ],
};
