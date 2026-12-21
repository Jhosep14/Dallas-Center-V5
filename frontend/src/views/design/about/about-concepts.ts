export const aboutConcepts = [
  { id: "in-conversation", name: ["En conversación", "In Conversation"] },
  { id: "try-it", name: ["Pruébalo", "Try It"] },
  { id: "find-your-route", name: ["Elige tu ruta", "Find Your Route"] },
] as const;

export type AboutConceptId = (typeof aboutConcepts)[number]["id"];
export type Language = 0 | 1;

export const practicePrompts = [
  {
    line: ["Could you ", " me where the station is?"],
    choices: ["say", "tell"],
    answer: "tell",
    explanation: [
      "Usa «tell» cuando dices a quién das la información. En esta frase, «me» es esa persona.",
      "Use “tell” when you name the person receiving the information. Here, that person is “me.”",
    ],
  },
  {
    line: ["I’d like to ", " a table for two."],
    choices: ["book", "ask"],
    answer: "book",
    explanation: [
      "«Book a table» significa reservar una mesa.",
      "“Book a table” means to reserve a table.",
    ],
  },
] as const;

export const visitorRoutes = [
  {
    intent: ["Quiero tomar clases", "I want to take classes"],
    title: ["Encuentra un grupo.", "Find a group."],
    description: [
      "Compara niveles y horarios en Cursos. Si decides empezar, el equipo te asigna un grupo cuando tu cuenta esté lista.",
      "Compare levels and schedules in Courses. If you decide to start, the team assigns your group once your account is ready.",
    ],
    link: ["Comparar cursos", "Compare courses"],
    href: "/courses",
  },
  {
    intent: ["Quiero practicar", "I want to practise"],
    title: ["Empieza con un juego.", "Start with a game."],
    description: [
      "Explora el catálogo de juegos y elige una actividad disponible para tu nivel.",
      "Explore the games catalogue and choose an activity available at your level.",
    ],
    link: ["Explorar juegos", "Explore games"],
    href: "/games",
  },
  {
    intent: ["Necesito ayuda", "I need help"],
    title: ["Cuéntanos qué necesitas.", "Tell us what you need."],
    description: [
      "Usa el formulario para consultar sobre tu clase, el acceso a tu cuenta o tus materiales.",
      "Use the contact form to ask about your class, account access, or materials.",
    ],
    link: ["Ir al formulario", "Go to the contact form"],
    href: "#contact",
  },
] as const;
