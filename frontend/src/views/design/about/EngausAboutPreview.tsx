"use client";

import {
  ArrowDown,
  ArrowLeft,
  ArrowUpRight,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { PageShell } from "@/views/modules/PageShell";
import styles from "./engaus-about-preview.module.css";

type ReviewStyle = "front-page" | "a-week-at-engaus";
type Translate = (spanish: string, english: string) => string;

const films = [
  {
    id: "party",
    name: "Party Pop",
    es: "Dos adjetivos opuestos. Dos globos que explotan juntos.",
    en: "Two opposite adjectives. Two balloons that burst together.",
  },
  {
    id: "connections",
    name: "Connections",
    es: "Cuatro palabras revelan la categoría que tienen en común.",
    en: "Four words reveal the category they have in common.",
  },
  {
    id: "hidden",
    name: "Hidden Words",
    es: "La imagen que coincide con la palabra vuela hacia la muñeca.",
    en: "The picture that matches the word flies into the nesting doll.",
  },
] as const;

function GameFilms({ t }: { t: Translate }) {
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const film = films[selected];

  useEffect(() => {
    const element = stage.current;
    const player = video.current;
    if (!element || !player) return;
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    let autoStart = !reducedMotion.matches;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) {
          player.pause();
        } else if (autoStart && !document.hidden) {
          autoStart = false;
          void player.play().catch(() => undefined);
        }
      },
      { threshold: 0.42 },
    );
    const suspendWhenHidden = () => {
      if (document.hidden) player.pause();
    };
    const motionChanged = () => {
      if (reducedMotion.matches) {
        autoStart = false;
        player.pause();
      }
    };
    observer.observe(element);
    document.addEventListener("visibilitychange", suspendWhenHidden);
    reducedMotion.addEventListener("change", motionChanged);
    return () => {
      observer.disconnect();
      player.pause();
      document.removeEventListener("visibilitychange", suspendWhenHidden);
      reducedMotion.removeEventListener("change", motionChanged);
    };
  }, [film.id]);

  function selectFilm(index: number) {
    if (index === selected) return;
    setPlaying(false);
    setEnded(false);
    setUnavailable(false);
    setSelected(index);
  }

  function togglePlayback() {
    const player = video.current;
    if (!player) return;
    if (player.paused) {
      if (player.ended) player.currentTime = 0;
      void player.play().catch(() => setUnavailable(true));
    } else {
      player.pause();
    }
  }

  const buttonLabel = playing
    ? t("Pausar", "Pause")
    : ended
      ? t("Repetir", "Replay")
      : t("Reproducir", "Play");

  return (
    <figure className={styles.films}>
      <div ref={stage} className={styles.reel} data-film={film.id}>
        <video
          key={film.id}
          ref={video}
          muted
          playsInline
          preload="none"
          src={`/design/about/motion/${film.id}.mp4`}
          poster={`/design/about/motion/${film.id}.webp`}
          aria-label={film.name}
          aria-describedby="film-caption"
          onPlay={() => {
            setPlaying(true);
            setEnded(false);
          }}
          onPause={() => setPlaying(false)}
          onEnded={() => {
            setPlaying(false);
            setEnded(true);
          }}
          onError={() => setUnavailable(true)}
        />
        <button
          type="button"
          className={styles.play}
          onClick={togglePlayback}
          aria-label={`${buttonLabel} ${film.name}`}
        >
          {playing ? (
            <Pause aria-hidden="true" />
          ) : ended ? (
            <RotateCcw aria-hidden="true" />
          ) : (
            <Play aria-hidden="true" />
          )}
        </button>
      </div>
      <div
        className={styles.filmPicker}
        role="group"
        aria-label={t("Elegir una animación", "Select a game film")}
      >
        {films.map((item, index) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={index === selected}
            onClick={() => selectFilm(index)}
          >
            {item.name}
          </button>
        ))}
      </div>
      <figcaption
        id="film-caption"
        className={styles.filmCaption}
        aria-live="polite"
      >
        {unavailable
          ? t(
              "La animación no se pudo cargar. ",
              "The animation could not load. ",
            )
          : null}
        {t(film.es, film.en)}
      </figcaption>
    </figure>
  );
}

function ClassroomGraphic({ t }: { t: Translate }) {
  return (
    <div aria-hidden="true" className={styles.classGraphic}>
      <span className={styles.classLetter}>
        Aa<span>.</span>
      </span>
      <div className={styles.classSkills}>
        <span>{t("Comprensión oral", "Listening")}</span>
        <span>{t("Expresión oral", "Speaking")}</span>
        <span>{t("Lectura", "Reading")}</span>
        <span>{t("Escritura", "Writing")}</span>
      </div>
    </div>
  );
}

function ClassLink({ t }: { t: Translate }) {
  return (
    <Link href="/courses" className={styles.inlineLink}>
      {t("Ver cursos", "View courses")} <ArrowUpRight aria-hidden="true" />
    </Link>
  );
}

function FrontPage({ t }: { t: Translate }) {
  return (
    <>
      <header className={styles.frontHero}>
        <h1>
          {t("Inglés en clase.", "English in class.")}
          <br />
          <em>{t("Inglés en juego.", "English at play.")}</em>
        </h1>
        <p>
          {t(
            "Engaus reúne clases en línea y juegos de inglés para niños y adolescentes. Empieza desde cero o sigue avanzando desde tu nivel.",
            "Engaus brings together live online classes and English games for children and teens. Start from the beginning or keep building on what you know.",
          )}
        </p>
      </header>
      <div className={styles.frontSpread}>
        <section
          className={styles.spreadColumn}
          aria-labelledby="classes-heading"
        >
          <div className={styles.spreadHeading}>
            <h2 id="classes-heading">{t("Clases en vivo", "Live classes")}</h2>
            <p>{t("Tres veces por semana", "Three times a week")}</p>
          </div>
          <ClassroomGraphic t={t} />
          <p className={styles.spreadCopy}>
            {t(
              "Trabaja las cuatro habilidades con tu docente. En el aula de Engaus encontrarás tu libro digital, actividades interactivas y tareas.",
              "Build all four skills with your teacher. Your Engaus classroom gives you access to your digital book, interactive activities, and classwork.",
            )}
          </p>
          <ClassLink t={t} />
        </section>
        <section
          className={styles.spreadColumn}
          aria-labelledby="showcase-heading"
        >
          <div className={styles.spreadHeading}>
            <h2 id="showcase-heading">
              {t("Juegos de inglés", "English games")}
            </h2>
            <p>{t("Tres juegos en acción", "Three games in action")}</p>
          </div>
          <GameFilms t={t} />
          <p className={styles.spreadCopy}>
            {t(
              "Descubre cómo un desafío de pocos segundos puede poner a prueba lo que entiendes, recuerdas y conectas en inglés.",
              "See how a short challenge can test what you understand, remember, and connect in English.",
            )}
          </p>
        </section>
      </div>
    </>
  );
}

function WeekPage({ t }: { t: Translate }) {
  return (
    <>
      <header className={styles.weekHero}>
        <h1>
          {t("Una semana", "A week")}
          <br />
          <em>{t("en Engaus.", "at Engaus.")}</em>
        </h1>
        <div>
          <p>
            {t(
              "Lo que aprendes en clase sigue contigo. Así se combinan las sesiones en vivo, los materiales y los juegos de inglés.",
              "What you learn in class stays with you. Here’s how live lessons, learning materials, and English games fit together.",
            )}
          </p>
          <a href="#week-lesson" className={styles.inlineLink}>
            {t("Ver una semana de ejemplo", "Explore a sample week")}{" "}
            <ArrowDown aria-hidden="true" />
          </a>
        </div>
      </header>
      <div className={styles.weekStory}>
        <section id="week-lesson" className={styles.weekChapter}>
          <div className={styles.weekText}>
            <h2>{t("En clase", "In class")}</h2>
            <p>
              {t(
                "Tres sesiones en vivo por semana. Tu docente parte de lo que ya entiendes y te ayuda a dar el siguiente paso en inglés.",
                "Three live sessions each week. Your teacher starts with what you already understand and helps you take the next step in English.",
              )}
            </p>
            <ul className={styles.chapterNotes}>
              <li>
                {t(
                  "Clases en línea con Google Workspace",
                  "Online classes with Google Workspace",
                )}
              </li>
              <li>
                {t(
                  "Lectura, escritura, escucha y conversación",
                  "Reading, writing, listening, and speaking",
                )}
              </li>
            </ul>
          </div>
          <ClassroomGraphic t={t} />
        </section>
        <section className={`${styles.weekChapter} ${styles.chapterReverse}`}>
          <div className={styles.weekText}>
            <h2>{t("Entre clases", "Between classes")}</h2>
            <p>
              {t(
                "Elige un reto. Encuentra palabras que van juntas, relaciona una imagen con una pista o reconoce dos adjetivos opuestos.",
                "Choose a challenge. Find words that belong together, match a picture to a clue, or spot two opposite adjectives.",
              )}
            </p>
          </div>
          <GameFilms t={t} />
        </section>
        <section className={styles.weekReturn}>
          <h2>{t("Tu aula al día siguiente", "Back in your classroom")}</h2>
          <p>
            {t(
              "Consulta lo que dejó tu docente, vuelve al libro digital y continúa tus actividades. Los materiales están incluidos con el curso.",
              "See what your teacher posted, revisit the digital book, and continue your classwork. Learning materials are included with the course.",
            )}
          </p>
          <ClassLink t={t} />
        </section>
      </div>
    </>
  );
}

function Teaching({ t }: { t: Translate }) {
  return (
    <section className={styles.teaching} aria-labelledby="levels-heading">
      <div>
        <h2 id="levels-heading">
          {t("Inglés para avanzar.", "English you can build on.")}
        </h2>
        <p>
          {t(
            "Engaus está pensado para quienes hablan español y quieren aprender inglés paso a paso. Trabajamos las cuatro habilidades y usamos los niveles del MCER para orientar el progreso.",
            "Engaus is designed for Spanish speakers who want to build their English step by step. We teach all four skills and use CEFR levels to guide progress.",
          )}
        </p>
      </div>
      <div className={styles.learningGoals}>
        <div>
          <h3>{t("Inglés del colegio", "School English")}</h3>
          <p>
            {t(
              "Refuerza lo que estás aprendiendo en el colegio y practica con un docente.",
              "Strengthen what you’re learning at school and practise it with a teacher.",
            )}
          </p>
        </div>
        <div>
          <h3>
            {t("Preparación para Cambridge", "Cambridge exam preparation")}
          </h3>
          <p>
            {t(
              "Preparación desde Starters, Movers y Flyers hasta C1 Advanced.",
              "Preparation from Starters, Movers, and Flyers through C1 Advanced.",
            )}
          </p>
        </div>
      </div>
    </section>
  );
}

function FamilyQuestions({ t }: { t: Translate }) {
  const questions = [
    [
      t("¿Cuándo son las clases?", "When are classes?"),
      t(
        "Cada grupo tiene tres clases en línea por semana. Consulta Cursos para ver los días y horarios de cada grupo.",
        "Each group meets online three times a week. The Courses page shows the days and times for each group.",
      ),
    ],
    [
      t("¿Cuánto dura el curso?", "How long does the course run?"),
      t(
        "Las fichas de los cursos indican los horarios y las fechas de inicio y cierre de cada grupo.",
        "The course listings show meeting times and the start and end dates for each group.",
      ),
    ],
    [
      t("¿Necesito comprar un libro?", "Do I need to buy a book?"),
      t(
        "El curso incluye el libro digital y los materiales interactivos de Engaus.",
        "Your course includes the digital book and Engaus’s interactive materials.",
      ),
    ],
    [
      t("¿Cómo se realiza el pago?", "How do I pay?"),
      t(
        "Escríbenos indicando el grupo que te interesa. Te explicaremos el proceso de pago directamente.",
        "Tell us which group you’re interested in. We’ll explain the payment process directly.",
      ),
    ],
  ];
  return (
    <section className={styles.faq} aria-labelledby="family-questions">
      <h2 id="family-questions">
        {t("Preguntas de las familias", "Questions families ask")}
      </h2>
      <div>
        {questions.map(([question, answer]) => (
          <details key={question}>
            <summary>{question}</summary>
            <p>{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

function ContactReview({ t }: { t: Translate }) {
  const [submitted, setSubmitted] = useState(false);
  return (
    <section
      className={styles.contact}
      id="contact"
      aria-labelledby="contact-title"
    >
      <div>
        <h2 id="contact-title">{t("Conversemos.", "Let’s talk.")}</h2>
        <p>
          {t(
            "Cuéntanos qué curso te interesa o qué te gustaría saber de Engaus.",
            "Tell us which course interests you or what you’d like to know about Engaus.",
          )}
        </p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <div className={styles.formPair}>
          <label>
            {t("Nombre", "Name")}
            <input name="name" autoComplete="name" required maxLength={100} />
          </label>
          <label>
            {t("Correo electrónico", "Email")}
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
        </div>
        <label>
          {t("Mensaje", "Message")}
          <textarea name="message" required rows={4} maxLength={2000} />
        </label>
        <button type="submit">
          {t("Probar formulario", "Test the form")}{" "}
          <ArrowUpRight aria-hidden="true" />
        </button>
        {submitted && (
          <p className={styles.formStatus} role="status">
            {t(
              "Formulario validado. La vista previa no envía mensajes.",
              "Form validated. This preview does not send messages.",
            )}
          </p>
        )}
      </form>
    </section>
  );
}

export function EngausAboutPreview({ variant }: { variant: ReviewStyle }) {
  const { locale } = useAccount();
  const [language, setLanguage] = useState<"es" | "en" | null>(null);
  const activeLanguage = language ?? locale;
  const t: Translate = (spanish, english) =>
    activeLanguage === "es" ? spanish : english;

  return (
    <PageShell>
      <div
        className={styles.preview}
        lang={activeLanguage}
        data-proposal={variant}
      >
        <nav
          className={styles.reviewBar}
          aria-label={t("Comparar propuestas", "Compare proposals")}
        >
          <div className={styles.reviewInner}>
            <Link href="/about" className={styles.current}>
              <ArrowLeft aria-hidden="true" />{" "}
              {t("Página actual", "Current page")}
            </Link>
            <div className={styles.proposals}>
              <Link
                href="/design/about/front-page"
                aria-current={variant === "front-page" ? "page" : undefined}
              >
                {t("La portada", "The Front Page")}
              </Link>
              <Link
                href="/design/about/a-week-at-engaus"
                aria-current={
                  variant === "a-week-at-engaus" ? "page" : undefined
                }
              >
                {t("Una semana en Engaus", "A Week at Engaus")}
              </Link>
            </div>
            <div
              className={styles.language}
              role="group"
              aria-label={t("Idioma de la propuesta", "Preview language")}
            >
              <button
                type="button"
                lang="es"
                aria-label="Español"
                aria-pressed={activeLanguage === "es"}
                onClick={() => setLanguage("es")}
              >
                ES
              </button>
              <button
                type="button"
                lang="en"
                aria-label="English"
                aria-pressed={activeLanguage === "en"}
                onClick={() => setLanguage("en")}
              >
                EN
              </button>
            </div>
          </div>
        </nav>
        <main className={styles.container}>
          {variant === "front-page" ? <FrontPage t={t} /> : <WeekPage t={t} />}
          <Teaching t={t} />
          <FamilyQuestions t={t} />
          <ContactReview t={t} />
        </main>
      </div>
    </PageShell>
  );
}
