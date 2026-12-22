// Navigation only. Content, feedback and audio stay with each activity.
import type { LearningLevel } from "../users.types";

import type { AssessmentUnit } from "../../../../shared/activities/assessment";

export const units: AssessmentUnit<LearningLevel>[] = [
  {
    level: "A1",
    number: 1,
    name: "Hello!",
    activities: [
      {
        skill: "speaking",
        title: "Nice to meet you!",
        description: {
          en: "Meet Sophie in Positano. Use your fictional ID card to introduce yourself and share eight details.",
          es: "Conoce a Sophie en Positano. Usa tu identificación ficticia para presentarte y compartir ocho datos.",
        },
        href: "/games/assessment/introductions",
        image: "/assets/vacation/terrace.png",
        portrait: "/assets/vacation/sophie.png",
      },
    ],
  },
  {
    level: "A1",
    number: 2,
    name: "My home",
    activities: [
      {
        skill: "listening",
        title: "DRAGOP · Bedroom",
        description: {
          en: "Listen to seven instructions and place the objects in the bedroom. You can play each track up to three times.",
          es: "Escucha siete instrucciones y coloca los objetos en el dormitorio. Puedes escuchar cada pista hasta tres veces.",
        },
        href: "/games/assessment/bedroom",
        image: "/assets/listen-place/bedroom/room.png",
      },
    ],
  },
];
