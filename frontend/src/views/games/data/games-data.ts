import type { InterfaceLocale } from "@/i18n/index";
import type { GameItem } from "@/views/games/types/catalog.types";

// A1 practice uses the daily play limit but has no graded level sets yet.
export const practiceGames = [
  {
    id: "meteor-defense",
    title: "S.O.S.",
    note: "A1",
    category: "Vocabulary",
    categoryClass: "category-vocab",
    images: ["/assets/meteor-defense/logo.png"],
    description:
      "Type the English word to stop each meteor. Practise A1 spelling with English words or Spanish clues.",
    features: ["SOS", "Meteor Defense", "Typing", "Translation"],
    href: "/games/meteor-defense",
  },
  {
    id: "word-blast",
    title: "Marble Adventures",
    note: "A1",
    category: "Spelling & Recall",
    categoryClass: "category-spelling",
    images: ["/assets/word-blast/logo.png"],
    description:
      "Aim the jaguar and shoot missing letters into the spiral. Complete A1 words for rooms and furniture.",
    features: ["Word Blast", "Jungle", "Missing letters", "Vocabulary"],
    href: "/games/word-blast",
  },
  {
    id: "dragop",
    title: "DRAGOP",
    note: "A1",
    category: "Listening",
    categoryClass: "category-vocab",
    images: ["/assets/listen-place/dragop.png"],
    description:
      "Listen to seven clues and drag each object to its place in the bedroom. Practise furniture and prepositions.",
    features: ["Bedroom", "Drag and drop", "Furniture", "Prepositions"],
    href: "/games/dragop",
  },
] as const satisfies readonly GameItem[];

export type PracticeGame = (typeof practiceGames)[number];

export const GAMES: readonly GameItem[] = [
  ...practiceGames,
  {
    id: "word-association",
    title: "Word Association",
    note: "Speaking practice",
    category: "Vocabulary",
    categoryClass: "category-vocab",
    images: ["/games/word-association.svg"],
    description:
      "Choose a topic and say as many different English words as you can in one minute.",
    features: ["Speaking", "10 Topics", "One Minute"],
    href: "/games/word-association",
  },
  {
    id: "party-pop",
    title: "Party Pop",
    note: "Two-minute challenge",
    category: "Vocabulary",
    categoryClass: "category-vocab",
    images: ["/games/party-pop/logo.webp"],
    description:
      "Pop pairs of opposite and related adjectives before the balloons fill the screen or time runs out.",
    features: ["Adjectives", "Opposites", "Related Words"],
    href: "/games/party-pop",
  },
  {
    id: "wordle",
    title: "Wordle",
    note: "⭐ Daily",
    category: "Word Puzzles",
    categoryClass: "category-puzzles",
    images: ["/games/wordle-lm.webp", "/games/wordle-dm.webp"],
    description:
      "Build vocabulary recall and spelling confidence by connecting familiar letters to a word you already know.",
    features: ["5-Letter Words", "Daily Challenge", "Deduction"],
    href: "/games/wordle",
  },
  {
    id: "connections",
    title: "Connections",
    note: "🔥 Popular",
    category: "Word Puzzles",
    categoryClass: "category-puzzles",
    images: ["/games/connections.webp"],
    description:
      "Strengthen semantic awareness by spotting the relationships that connect words and organizing them into meaningful groups.",
    features: ["Categorization", "Word Associations", "Logic"],
    href: "/games/connections",
  },
  {
    id: "strands",
    title: "Strands",
    note: "🧩 Theme Hunt",
    category: "Word Puzzles",
    categoryClass: "category-puzzles",
    images: ["/games/strands-lm.webp", "/games/strands-dm.webp"],
    description:
      "Develop flexible word knowledge by discovering shared themes, related vocabulary, and the idea that links them together.",
    features: ["Grid Search", "Spanagram", "Theme Mystery"],
    href: "/games/strands",
  },
  {
    id: "spelling-bee",
    title: "Spelling Bee",
    note: "🐝 Hive",
    category: "Spelling & Recall",
    categoryClass: "category-spelling",
    images: ["/games/spelling-bee.webp"],
    description:
      "Improve spelling patterns and vocabulary range by forming new words from a small set of familiar letters.",
    features: ["7-Letter Hive", "Pangram Hunt", "Vocabulary"],
    href: "/games/spelling-bee",
  },
  {
    id: "deep-vocabulary",
    title: "Deep Vocabulary",
    note: "📚 Lexicon",
    category: "Vocabulary",
    categoryClass: "category-vocab",
    images: [
      "/games/deep-vocabulary-lm.webp",
      "/games/deep-vocabulary-dm.webp",
    ],
    description:
      "Deepen word knowledge by exploring meaning, context, collocations, and the subtle differences between related words.",
    features: ["Collocations", "Contextual Clues", "Advanced Lexis"],
    href: "/games/deep-vocabulary",
  },
  {
    id: "hidden-words",
    title: "Hidden Words",
    note: "Visual memory",
    category: "Word Puzzles",
    categoryClass: "category-puzzles",
    images: ["/games/hidden-words-lm.webp", "/games/hidden-words-dm.webp"],
    description:
      "Match English words to pictures and fill four nesting dolls before you lose all three hearts.",
    features: ["Picture matching", "Visual memory", "Vocabulary"],
    href: "/games/hidden-words",
  },
  {
    id: "the-grammar",
    title: "Precision Grammar",
    note: "🎯 Accuracy",
    category: "Grammar",
    categoryClass: "category-grammar",
    images: ["/games/precision.webp"],
    description:
      "Improve accuracy and confidence by noticing how grammar choices make meaning clear in everyday English.",
    features: ["Transformations", "Syntax Accuracy", "Tense Drills"],
    href: "/games/the-grammar",
  },
  {
    id: "browser",
    title: "Browser",
    note: "📖 Reading",
    category: "Reading",
    categoryClass: "category-reading",
    images: ["/games/browser-lm.webp", "/games/browser-dm.webp"],
    description:
      "Build reading comprehension by finding evidence, connecting ideas, and interpreting increasingly complex texts.",
    features: [
      "20 Readings per Level",
      "Evidence Questions",
      "CEFR Progression",
    ],
    href: "/games/browser",
  },
  {
    id: "processing-information",
    title: "Words Per Minute",
    note: "⏱️ Reading Pace",
    category: "Reading",
    categoryClass: "category-reading",
    images: ["/games/wpm.webp"],
    description:
      "Build reading fluency by following a paced word stream, remembering key details, and increasing speed after accurate answers.",
    features: ["20 Readings per Level", "Adaptive WPM", "Comprehension"],
    href: "/games/processing-information",
  },
] as const;

const SPANISH_GAME_COPY: Record<
  string,
  Pick<GameItem, "note" | "category" | "description" | "features">
> = {
  "meteor-defense": {
    note: "A1",
    category: "Vocabulario",
    description:
      "Escribe la palabra en inglés para destruir cada meteorito. Practica vocabulario A1 con palabras en inglés o pistas en español.",
    features: ["SOS", "Meteor Defense", "Ortografía", "Traducción"],
  },
  dragop: {
    note: "A1",
    category: "Comprensión auditiva",
    description:
      "Escucha siete pistas y arrastra cada objeto a su lugar en el dormitorio. Practica los muebles y las preposiciones.",
    features: [
      "Dormitorio",
      "Arrastrar y soltar",
      "Muebles",
      "Preposiciones",
      "Listening",
    ],
  },
  "word-blast": {
    note: "A1",
    category: "Ortografía y memoria",
    description:
      "Apunta con el jaguar y dispara las letras que faltan. Completa palabras de nivel A1 sobre habitaciones y muebles.",
    features: ["Word Blast", "Canicas", "Selva", "Vocabulario"],
  },
  "party-pop": {
    note: "Reto de dos minutos",
    category: "Vocabulario",
    description:
      "Explota pares de adjetivos opuestos o relacionados antes de que los globos llenen la pantalla o se acabe el tiempo.",
    features: ["Adjetivos", "Opuestos", "Palabras relacionadas"],
  },
  wordle: {
    note: "⭐ Diario",
    category: "Juegos de palabras",
    description:
      "Refuerza el vocabulario y la ortografía al conectar letras conocidas con una palabra que ya conoces.",
    features: ["Palabras de 5 letras", "Reto diario", "Deducción"],
  },
  connections: {
    note: "🔥 Popular",
    category: "Juegos de palabras",
    description:
      "Fortalece la comprensión de significados al descubrir relaciones entre palabras y organizarlas en grupos.",
    features: ["Categorización", "Asociaciones", "Lógica"],
  },
  strands: {
    note: "🧩 Busca el tema",
    category: "Juegos de palabras",
    description:
      "Desarrolla un vocabulario flexible al descubrir temas, palabras relacionadas y la idea que las une.",
    features: ["Sopa de letras", "Spangram", "Tema misterioso"],
  },
  "spelling-bee": {
    note: "🐝 Colmena",
    category: "Ortografía y memoria",
    description:
      "Mejora patrones de ortografía y amplía tu vocabulario formando palabras con un pequeño grupo de letras.",
    features: ["Colmena de 7 letras", "Busca el pangrama", "Vocabulario"],
  },
  "deep-vocabulary": {
    note: "📚 Léxico",
    category: "Vocabulario",
    description:
      "Profundiza tu conocimiento de las palabras mediante su significado, contexto, combinaciones y matices.",
    features: ["Combinaciones", "Pistas de contexto", "Léxico avanzado"],
  },
  "hidden-words": {
    note: "Memoria visual",
    category: "Juegos de palabras",
    description:
      "Relaciona cada palabra en inglés con su imagen y llena las cuatro matrioshkas antes de perder tus tres vidas.",
    features: ["Asociación de imágenes", "Memoria visual", "Vocabulario"],
  },
  "the-grammar": {
    note: "🎯 Exactitud",
    category: "Gramática",
    description:
      "Mejora tu precisión al notar cómo las decisiones gramaticales aclaran el significado en inglés cotidiano.",
    features: [
      "Transformaciones",
      "Precisión sintáctica",
      "Práctica de tiempos",
    ],
  },
  browser: {
    note: "📖 Lectura",
    category: "Lectura",
    description:
      "Desarrolla la comprensión lectora al buscar evidencias, conectar ideas e interpretar textos cada vez más complejos.",
    features: [
      "20 lecturas por nivel",
      "Preguntas de evidencia",
      "Progresión MCER",
    ],
  },
  "processing-information": {
    note: "⏱️ Ritmo lector",
    category: "Lectura",
    description:
      "Mejora la fluidez con palabras a ritmo controlado, recuerda detalles y aumenta la velocidad tras responder bien.",
    features: ["20 lecturas por nivel", "PPM adaptables", "Comprensión"],
  },
};

export function getLocalizedGames(
  locale: InterfaceLocale,
): readonly GameItem[] {
  if (locale === "en") return GAMES;
  return GAMES.map((game) => ({
    ...game,
    ...SPANISH_GAME_COPY[game.id],
    title: game.title,
  }));
}
