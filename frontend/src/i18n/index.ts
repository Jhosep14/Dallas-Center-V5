import workspaceSpanish from "./workspace-es.json";
import { PLAYABLE_LEVELS } from "@/views/games/shared/vocabulary/game-eligibility";
import type {
  ProgressionLevel,
  VocabularyGame,
} from "@/views/games/shared/vocabulary/vocabulary.types";

export type InterfaceLocale = "es" | "en";

const LAST_SPANISH_LEVEL: ProgressionLevel = "A2";

/**
 * Spanish is the public/default interface. Signed-in learners move to the
 * English interface when their active curriculum level reaches A2+.
 */
export function resolveInterfaceLocale(
  level: ProgressionLevel | null | undefined,
): InterfaceLocale {
  if (!level) return "es";
  return PLAYABLE_LEVELS.indexOf(level) <=
    PLAYABLE_LEVELS.indexOf(LAST_SPANISH_LEVEL)
    ? "es"
    : "en";
}

const spanish: Record<string, string> = {
  About: "Nosotros",
  Account: "Cuenta",
  "Account menu": "Menú de cuenta",
  Books: "Libros",
  "Books Access": "Acceso a libros",
  "Books Catalog": "Catálogo de libros",
  "Browse Available Games": "Ver juegos disponibles",
  "Clear Search": "Borrar búsqueda",
  "Close account dialog": "Cerrar ventana de cuenta",
  "Close navigation menu": "Cerrar menú de navegación",
  "Connect With Us": "Conéctate con nosotros",
  Contact: "Contacto",
  Continue: "Continuar",
  "Continue with Google": "Continuar con Google",
  Copyright: "Derechos de autor",
  "Create account": "Crear cuenta",
  "Developer account": "Cuenta de desarrollador",
  "Developer Board": "Panel de desarrollo",
  "Developer Console": "Consola de desarrollo",
  Disclaimer: "Aviso legal",
  Games: "Juegos",
  "Game Access": "Acceso a juegos",
  "Get Started": "Comenzar",
  Home: "Inicio",
  "Loading game…": "Cargando juego…",
  "Log Out": "Cerrar sesión",
  Login: "Iniciar sesión",
  "Log in or sign up": "Inicia sesión o regístrate",
  "Main navigation": "Navegación principal",
  "My Learning": "Mi aprendizaje",
  Navigation: "Navegación",
  "No games found": "No se encontraron juegos",
  "Open navigation menu": "Abrir menú de navegación",
  "Play Again": "Jugar de nuevo",
  "PLAY AGAIN": "JUGAR DE NUEVO",
  "Play Now ▶": "Jugar ahora ▶",
  Privacy: "Privacidad",
  "Privacy Policy": "Política de privacidad",
  Resources: "Recursos",
  "Royal Quiz": "Quiz Real",
  Settings: "Configuración",
  "Sign in": "Iniciar sesión",
  "SIGN IN": "INICIAR SESIÓN",
  "Signing out…": "Cerrando sesión…",
  Student: "Estudiante",
  "Student account": "Cuenta de estudiante",
  Support: "Soporte",
  "System Operational": "Sistema operativo",
  "Teacher Access": "Acceso docente",
  Terms: "Términos",
  "Terms of Service": "Términos del servicio",
  "Your current access": "Tu acceso actual",
  "Open dictionary notebook": "Abrir cuaderno de vocabulario",
  "Close dictionary notebook": "Cerrar cuaderno de vocabulario",
  "Vocabulary notebook": "Cuaderno de vocabulario",
  "My word notebook": "Mi cuaderno de palabras",
  "Dictionary type": "Tipo de diccionario",
  Personal: "Personal",
  Class: "Clase",
  Dismiss: "Descartar",
  "Search words": "Buscar palabras",
  "Search your words": "Busca tus palabras",
  Add: "Agregar",
  "Filter by part of speech": "Filtrar por categoría gramatical",
  "All word types": "Todas las categorías",
  "Filter by level": "Filtrar por nivel",
  "All levels": "Todos los niveles",
  "Filter by class": "Filtrar por clase",
  "All classes": "Todas las clases",
  "Sort words": "Ordenar palabras",
  Newest: "Más recientes",
  "Teachers add shared words": "Los docentes agregan palabras compartidas",
  "Opening your notebook…": "Abriendo tu cuaderno…",
  "Your notebook is ready": "Tu cuaderno está listo",
  "No class words yet": "Aún no hay palabras de clase",
  "Add a word or choose a recommendation for your level.":
    "Agrega una palabra o elige una recomendación para tu nivel.",
  "Shared words from your teachers will appear here.":
    "Las palabras compartidas por tus docentes aparecerán aquí.",
  "Add the first word": "Agregar la primera palabra",
  "Current vocabulary": "Vocabulario actual",
  "Earlier vocabulary": "Vocabulario anterior",
  "Saved vocabulary": "Vocabulario guardado",
  "1 word": "1 palabra",
  words: "palabras",
  Edit: "Editar",
  "New drawing": "Nuevo dibujo",
  Remove: "Eliminar",
  "Edit word": "Editar palabra",
  "Add a word": "Agregar una palabra",
  "EDIT ENTRY": "EDITAR ENTRADA",
  "NEW ENTRY": "NUEVA ENTRADA",
  "Update this word": "Actualizar esta palabra",
  "Build a dictionary card": "Crear una tarjeta de diccionario",
  "Close form": "Cerrar formulario",
  "Publish to": "Publicar en",
  students: "estudiantes",
  Level: "Nivel",
  "Word or phrase": "Palabra o frase",
  "Type a word…": "Escribe una palabra…",
  "Look up": "Buscar",
  "Play pronunciation": "Reproducir pronunciación",
  "Stop pronunciation": "Detener pronunciación",
  "Suggested for your level": "Sugerencias para tu nivel",
  "Choose the intended meaning": "Elige el significado correcto",
  Recommended: "Recomendado",
  "Automatically linked information": "Información vinculada automáticamente",
  "This dictionary information is locked.":
    "Esta información del diccionario está bloqueada.",
  "Manual fallback is active. Complete the fields below.":
    "El modo manual está activo. Completa los campos siguientes.",
  "Part of speech": "Categoría gramatical",
  Definition: "Definición",
  "Example sentence": "Oración de ejemplo",
  optional: "opcional",
  "Spanish translation": "Traducción al español",
  "Required for A1 and A1+": "Obligatoria para A1 y A1+",
  "Automatic visual": "Imagen automática",
  "A precise photo is used only for high-confidence concrete words; otherwise a contextual drawing is generated.":
    "Se usa una foto precisa solo para palabras concretas de alta confianza; de lo contrario se genera un dibujo contextual.",
  "Curated photos are available. Add the OpenAI API key to generate contextual drawings.":
    "Hay fotos seleccionadas disponibles. Agrega la clave de OpenAI para generar dibujos contextuales.",
  "Creating your card…": "Creando tu tarjeta…",
  "Save changes": "Guardar cambios",
  "Add to notebook": "Agregar al cuaderno",
};

export function translate(locale: InterfaceLocale, source: string): string {
  return locale === "es"
    ? (workspaceSpanish[source as keyof typeof workspaceSpanish] ??
        spanish[source] ??
        source)
    : source;
}

const spanishVocabularyGames: Partial<
  Record<VocabularyGame["id"], Pick<VocabularyGame, "category" | "description">>
> = {
  connections: {
    category: "Relaciones entre palabras",
    description: "Encuentra cuatro palabras que pertenecen al mismo grupo.",
  },
  "spelling-bee": {
    category: "Ortografía",
    description: "Forma palabras con las letras de la colmena.",
  },
  wordle: {
    category: "Memoria de palabras",
    description: "Adivina la palabra en seis intentos.",
  },
  strands: {
    category: "Temas ocultos",
    description: "Encuentra las palabras temáticas y el spangram.",
  },
  "deep-vocabulary": {
    category: "Vocabulario",
    description:
      "Elige el sinónimo o la traducción mientras tu submarino desciende.",
  },
  "hidden-words": {
    category: "Memoria visual",
    description: "Recuerda el vocabulario ilustrado del bloque activo.",
  },
  "the-grammar": {
    category: "Gramática",
    description: "Decide si cada oración es válida o contiene un error.",
  },
  browser: {
    category: "Comprensión lectora",
    description:
      "Lee con atención, encuentra evidencias y responde seis preguntas.",
  },
  "processing-information": {
    category: "Fluidez lectora",
    description:
      "Lee palabras a un ritmo controlado, recuerda detalles y aumenta tu velocidad.",
  },
};

export function localizeVocabularyGame(
  game: VocabularyGame,
  locale: InterfaceLocale,
): VocabularyGame {
  return locale === "es"
    ? { ...game, ...spanishVocabularyGames[game.id], name: game.name }
    : game;
}
