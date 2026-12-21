import { b22026ListeningExam } from "./b22026-listening";
import { b22026ReadingExam } from "./b22026-reading";
import { b22026SpeakingExam } from "./b22026-speaking";
import { b22026WritingExam } from "./b22026-writing";
import type {
  ExamAsset,
  QuestionOption,
  ReadingPage,
  ReadingQuestionLayout,
} from "./types";

export type ServerQuestion = {
  id: string;
  type: "text" | "single" | "long-text" | "colour" | "speaking";
  prompt: string;
  options?: QuestionOption[];
  points: number;
  manualReview?: boolean;
  assetIds?: string[];
  instruction?: string;
  placeholder?: string;
  maxLength?: number;
  minWords?: number;
  maxWords?: number;
  section?: string;
  part?: number;
  targetOptions?: QuestionOption[];
  colourOptions?: QuestionOption[];
  correctAnswer?: string;
  acceptedAnswers?: string[];
  explanation?: string;
  reading?: ReadingQuestionLayout;
  writingNotes?: string[];
  listening?: { groupId: string; number: number };
  answerWordLimit?: { min: number; max: number; keyword: string };
};

export type ServerExam = {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  itemCount: number;
  available: boolean;
  unavailableReason?: string;
  section: string;
  level: string;
  source: string;
  timingNote: string;
  assets: ExamAsset[];
  questions: ServerQuestion[];
  accessCode?: string;
  readingPages?: ReadingPage[];
  speakingPairs?: Array<{ id: string; prompt: string; asset: ExamAsset }>;
};

const image = (
  id: string,
  filename: string,
  label: string,
  sourcePage: number,
): ExamAsset => ({
  id,
  filename,
  kind: "image",
  contentType: "image/png",
  label,
  sourcePage,
});

const audio = (
  id: string,
  filename: string,
  label: string,
  durationSeconds: number,
): ExamAsset => ({
  id,
  filename,
  kind: "audio",
  contentType: "audio/mpeg",
  label,
  durationSeconds,
});

const option = (id: string, label: string): QuestionOption => ({ id, label });

const readingWords = [
  "a diary",
  "a businessman",
  "a calendar",
  "a desert",
  "an ocean",
  "caves",
  "a tyre",
  "an engine",
  "a waiter",
  "a dentist",
  "a dictionary",
  "a motorway",
  "woods",
  "an ambulance",
  "a postcard",
];

const readingDefinitions: Array<[string, string]> = [
  [
    "These are dark cold places inside mountains, and sometimes bats live in them.",
    "caves",
  ],
  [
    "A driver takes people who are very ill to see doctors in hospital in this.",
    "an ambulance",
  ],
  [
    "If you can’t spell a word, you can look for the meanings and spellings of different words in this.",
    "a dictionary",
  ],
  ["This person carries meals on plates to people in restaurants.", "a waiter"],
  [
    "This is a very dry place where there is usually sand on the ground.",
    "a desert",
  ],
  [
    "If you go for a walk in these, you see some trees and perhaps birds, too.",
    "woods",
  ],
  ["You go and see this person if you have a hole in your tooth.", "a dentist"],
  [
    "This is something you write on and send to a friend when you are on holiday.",
    "a postcard",
  ],
  [
    "This is a kind of road where you can travel very quickly from city to city.",
    "a motorway",
  ],
  [
    "You find this round and black thing on the wheels of cars and motorbikes.",
    "a tyre",
  ],
];

const conversationOptions: QuestionOption[] = [
  option("A", "So do I! It’s horrible!"),
  option(
    "B",
    "Hello Michael, I was feeling sick so I stayed in bed. (example)",
  ),
  option("C", "Did you? I just watched TV all day."),
  option("D", "Yes, they have. Thank you very much."),
  option("E", "No. I had a terrible cold but it’s better now."),
  option("F", "A few, I hope you’ll enjoy them."),
  option("G", "Would you like to play it soon?"),
  option("H", "This afternoon? OK! I could show you my new computer then too!"),
];

const conversation: Array<[string, string]> = [
  ["What was the matter? Did you have a sore head?", "E"],
  ["I hate being ill.", "A"],
  [
    "In our English lesson, we had to answer some questions about a story.",
    "C",
  ],
  ["I can come to your house after school if you like.", "H"],
  ["Have you got any games that we can play?", "F"],
];

const beachPeople: QuestionOption[] = [
  option(
    "boy-eating-ice-cream",
    "The boy lying on a chair, eating an ice cream and reading",
  ),
  option(
    "girl-pink-skirt-volleyball",
    "The girl in a pink skirt playing volleyball",
  ),
  option(
    "angry-man-pointing-ball",
    "The man looking angry and pointing towards the ball",
  ),
  option("boy-pushing-on-jetty", "The boy pushing another boy into the sea"),
  option(
    "girl-hat-fishing-net",
    "The girl wearing a hat and holding a fishing net",
  ),
  option("boy-blue-shorts-shell", "The boy in blue shorts holding a shell"),
  option(
    "girl-with-swimming-ring",
    "The girl standing on the jetty with a swimming ring",
  ),
  option(
    "girl-purple-shirt-volleyball",
    "The girl in a purple top on the other side of the volleyball net",
  ),
  option("small-girl-ice-cream", "The small girl whose ice cream is falling"),
  option("boy-falling-into-sea", "The boy falling from the jetty into the sea"),
];

const nameMatches: Array<[string, string]> = [
  ["Emma", "girl-pink-skirt-volleyball"],
  ["William", "angry-man-pointing-ball"],
  ["Oliver", "boy-pushing-on-jetty"],
  ["Daisy", "girl-hat-fishing-net"],
  ["Jack", "boy-blue-shorts-shell"],
];

const paintingPeople: Array<[string, string]> = [
  ["Mrs Hill", "E"],
  ["Mr Bridges", "D"],
  ["Mrs Cook", "H"],
  ["Mrs West", "C"],
  ["Miss Richards", "A"],
];

const base = {
  level: "A2 Flyers",
  available: true,
  source:
    "Teacher-supplied selected pages from Cambridge English Young Learners sample papers, 2018, Volume 2.",
  timingNote: "The time limit is set by your teacher for these selected tasks.",
};

export const exams: ServerExam[] = [
  {
    ...base,
    id: "flyers-reading",
    title: "A2 Flyers Reading",
    section: "Reading",
    description:
      "Selected Reading Parts 1 and 2: word meanings and a conversation. 15 questions, automatically marked.",
    durationMinutes: 15,
    itemCount: 15,
    assets: [
      image(
        "reading-part1",
        "reading-part1.png",
        "Reading Part 1: definitions and word bank",
        8,
      ),
      image(
        "reading-part2-dialogue",
        "reading-part2-dialogue.png",
        "Reading Part 2: Michael and Sally’s conversation",
        9,
      ),
      image(
        "reading-part2-options",
        "reading-part2-options.png",
        "Reading Part 2: answer choices A–H",
        10,
      ),
    ],
    questions: [
      ...readingDefinitions.map(([prompt, correctAnswer], index) => ({
        id: `reading-p1-${index + 1}`,
        type: "text" as const,
        section: "Reading",
        part: 1,
        prompt: `${index + 1}. ${prompt}`,
        instruction: `Choose the correct word or words from the word bank and type them. Word bank: ${readingWords.join("; ")}. Example: Some people write in this at the end of every day. Answer: a diary.`,
        placeholder: "Type the word or words",
        maxLength: 100,
        points: 1,
        assetIds: ["reading-part1"],
        correctAnswer,
      })),
      ...conversation.map(([line, correctAnswer], index) => ({
        id: `reading-p2-${index + 1}`,
        type: "single" as const,
        section: "Reading",
        part: 2,
        prompt: `${index + 1}. Michael: “${line}” What does Sally say?`,
        instruction:
          "Read the conversation and choose the best answer A–H. You do not need to use all the letters. In the example, Sally answers B when Michael asks why she was not at school yesterday.",
        options: conversationOptions,
        points: 1,
        assetIds: ["reading-part2-dialogue", "reading-part2-options"],
        correctAnswer,
      })),
    ],
  },
  {
    ...base,
    id: "flyers-writing",
    title: "A2 Flyers Writing",
    section: "Writing",
    description:
      "Selected Writing Part 7: write a story about three pictures. Your teacher will mark this task out of 10.",
    durationMinutes: 12,
    itemCount: 1,
    assets: [
      image(
        "writing-story",
        "writing-story.png",
        "Writing Part 7: the three circus pictures",
        11,
      ),
    ],
    questions: [
      {
        id: "writing-p7-story",
        type: "long-text" as const,
        section: "Writing",
        part: 7,
        prompt:
          "Look at the three pictures. Write about this story. Write 20 or more words.",
        instruction:
          "Use all three pictures to tell the story in your own words. Your teacher will read your story and give the mark. It will not receive an automatic writing grade.",
        placeholder: "Write your story here…",
        minWords: 20,
        maxLength: 5000,
        points: 10,
        manualReview: true,
        assetIds: ["writing-story"],
      },
    ],
  },
  {
    ...base,
    id: "flyers-listening",
    title: "A2 Flyers Listening",
    section: "Listening",
    description:
      "Selected Listening Parts 1 and 3: match people and choose pictures. 10 questions, automatically marked. Part 5 is completed on paper separately.",
    durationMinutes: 25,
    itemCount: 10,
    assets: [
      image(
        "listening-part1",
        "listening-part1.png",
        "Listening Part 1: the beach picture",
        2,
      ),
      audio(
        "listening-part1-audio",
        "listening-part1.mp3",
        "Listening Part 1 audio",
        326.988125,
      ),
      image(
        "listening-part3-people",
        "listening-part3-people.png",
        "Listening Part 3: the painters",
        4,
      ),
      image(
        "listening-part3-pictures",
        "listening-part3-pictures.png",
        "Listening Part 3: pictures A–H",
        5,
      ),
      audio(
        "listening-part3-audio",
        "listening-part3.mp3",
        "Listening Part 3 audio",
        363.918688,
      ),
    ],
    questions: [
      ...nameMatches.map(([name, correctAnswer], index) => ({
        id: `listening-p1-${index + 1}`,
        type: "single" as const,
        section: "Listening",
        part: 1,
        prompt: `${index + 1}. Which person is ${name}?`,
        instruction:
          "Listen to Part 1 and look at the beach picture. Select the person that matches the name. This is the online equivalent of drawing a line. David is the example in the picture.",
        options: beachPeople,
        points: 1,
        assetIds: ["listening-part1", "listening-part1-audio"],
        correctAnswer,
      })),
      ...paintingPeople.map(([name, correctAnswer], index) => ({
        id: `listening-p3-${index + 1}`,
        type: "single" as const,
        section: "Listening",
        part: 3,
        prompt: `${index + 1}. Which picture did ${name} paint?`,
        instruction:
          "Listen to Part 3 and choose a picture letter A–H. Mr Green and picture B are the example.",
        options: "ABCDEFGH"
          .split("")
          .map((letter) => option(letter, `Picture ${letter}`)),
        points: 1,
        assetIds: [
          "listening-part3-people",
          "listening-part3-pictures",
          "listening-part3-audio",
        ],
        correctAnswer,
      })),
    ],
  },
  b22026ReadingExam,
  b22026SpeakingExam,
  b22026WritingExam,
  b22026ListeningExam,
  {
    id: "exam-monitor-demo",
    title: "Exam helper demo",
    description:
      "A short demonstration of the optional exam helper and live status.",
    durationMinutes: 3,
    itemCount: 1,
    available: true,
    section: "Reading",
    level: "Demo",
    source: "Original Dallas Center demonstration content.",
    timingNote: "Three-minute demonstration.",
    accessCode: "MONITOR-DEMO",
    assets: [],
    questions: [
      {
        id: "monitor-demo-1",
        type: "single",
        prompt: "Complete the sentence: She ___ English every day.",
        options: [
          option("study", "study"),
          option("studies", "studies"),
          option("studying", "studying"),
        ],
        points: 1,
        correctAnswer: "studies",
      },
    ],
  },
];
