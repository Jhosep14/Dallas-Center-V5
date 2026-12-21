"use client";

import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { PageShell } from "@/views/modules/PageShell";
import {
  aboutConcepts,
  practicePrompts,
  visitorRoutes,
  type AboutConceptId,
  type Language,
} from "./about-concepts";
import s from "./about-concept.module.css";

function Conversation({ language }: { language: Language }) {
  return (
    <>
      <div className={s.conversationHero}>
        <div className={s.conversationCopy}>
          <h1 id="preview-title">
            {language ? (
              <>
                English in <em>conversation.</em>
              </>
            ) : (
              <>
                Inglés en <em>conversación.</em>
              </>
            )}
          </h1>
          <p className={s.lead}>
            {language
              ? "Ask a better question. Tell a story. Find the words you need for a real conversation."
              : "Haz una pregunta. Cuenta una historia. Encuentra las palabras que necesitas para conversar."}
          </p>
          <Link className={s.primary} href="/courses">
            {language ? "Explore classes" : "Explorar clases"}{" "}
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        <figure className={s.conversationImage}>
          <img
            src="/design/about/in-conversation.webp"
            width={1200}
            height={800}
            alt={
              language
                ? "Two people talking across a table"
                : "Dos personas conversan frente a frente"
            }
          />
        </figure>
      </div>
      <section className={s.editorial} aria-labelledby="conversation-topics">
        <h2 id="conversation-topics">
          {language ? "Where to use your English" : "Dónde usar tu inglés"}
        </h2>
        <dl>
          <div>
            <dt>{language ? "In class" : "En clase"}</dt>
            <dd>
              {language
                ? "Find a course by level and schedule. Once you’re assigned a group, use your classroom for classwork and materials."
                : "Encuentra un curso según tu nivel y horario. Cuando tengas un grupo, usa el aula para acceder a tus actividades y materiales."}
            </dd>
          </div>
          <div>
            <dt>{language ? "Between classes" : "Entre clases"}</dt>
            <dd>
              {language
                ? "Practise vocabulary, spelling and grammar with the games catalogue."
                : "Practica vocabulario, ortografía y gramática con el catálogo de juegos."}
            </dd>
          </div>
        </dl>
      </section>
    </>
  );
}

function TryIt({ language }: { language: Language }) {
  const [question, setQuestion] = useState(0);
  const [choice, setChoice] = useState<string | null>(null);
  const prompt = practicePrompts[question];
  const choices = useRef<HTMLDivElement>(null);
  const correct = choice === prompt.answer;
  useEffect(() => {
    if (question > 0) choices.current?.querySelector("button")?.focus();
  }, [question]);
  return (
    <>
      <div className={s.tryHero}>
        <h1 id="preview-title">
          {language ? "Try a little English." : "Prueba un poco de inglés."}
        </h1>
        <p className={s.lead}>
          {language
            ? "Start with a phrase you could use today."
            : "Empieza con una frase que podrías usar hoy."}
        </p>
        <section className={s.practice} aria-labelledby="practice-title">
          <div className={s.practiceHeading}>
            <h2 id="practice-title">
              {language ? "Complete the sentence" : "Completa la frase"}
            </h2>
            <span>
              {question + 1} / {practicePrompts.length}
            </span>
          </div>
          <p className={s.sentence} lang="en">
            {prompt.line[0]}
            <strong>{correct ? prompt.answer : "____"}</strong>
            {prompt.line[1]}
          </p>
          <div
            className={s.choices}
            ref={choices}
            aria-label={language ? "Answer choices" : "Opciones de respuesta"}
            role="group"
          >
            {prompt.choices.map((answer) => (
              <button
                key={answer}
                type="button"
                onClick={() => setChoice(answer)}
                aria-pressed={choice === answer}
                lang="en"
              >
                {answer}
              </button>
            ))}
          </div>
          <div role="status" className={s.answer}>
            {choice &&
              (correct
                ? prompt.explanation[language]
                : language
                  ? "Try the other word."
                  : "Prueba la otra palabra.")}
          </div>
          {correct && question === 0 && (
            <button
              className={s.next}
              type="button"
              onClick={() => {
                setQuestion(1);
                setChoice(null);
              }}
            >
              {language ? "Next sentence" : "Siguiente frase"}{" "}
              <ArrowRight aria-hidden="true" />
            </button>
          )}
          {correct && question === 1 && (
            <Link className={s.next} href="/games">
              {language ? "Explore the games" : "Explorar los juegos"}{" "}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          )}
        </section>
      </div>
      <section
        className={s.afterPractice}
        aria-labelledby="after-practice-title"
      >
        <h2 id="after-practice-title">
          {language ? "Keep practising" : "Sigue practicando"}
        </h2>
        <div>
          <Link href="/games">
            <strong>{language ? "Play a game" : "Juega una partida"}</strong>
            <ArrowUpRight aria-hidden="true" />
            <span>
              {language
                ? "Explore activities by skill and level."
                : "Explora actividades por habilidad y nivel."}
            </span>
          </Link>
          <Link href="/courses">
            <strong>
              {language
                ? "Find an English class"
                : "Encuentra una clase de inglés"}
            </strong>
            <ArrowUpRight aria-hidden="true" />
            <span>
              {language
                ? "Compare class schedules and levels."
                : "Compara los horarios y niveles."}
            </span>
          </Link>
        </div>
      </section>
    </>
  );
}

function FindYourRoute({ language }: { language: Language }) {
  const [selected, setSelected] = useState(0);
  const route = visitorRoutes[selected];
  return (
    <>
      <div className={s.routeHero}>
        <h1 id="preview-title">
          {language ? "What brings you here?" : "¿Qué buscas hoy?"}
        </h1>
        <div className={s.routeChooser}>
          <div
            className={s.routeChoices}
            role="group"
            aria-label={language ? "Choose your goal" : "Elige tu objetivo"}
          >
            {visitorRoutes.map(({ intent, href }, index) => (
              <button
                key={href}
                type="button"
                aria-pressed={selected === index}
                onClick={() => setSelected(index)}
              >
                {intent[language]} <ArrowRight aria-hidden="true" />
              </button>
            ))}
          </div>
          <section className={s.routeResult} aria-labelledby="route-title">
            <div aria-live="polite">
              <h2 id="route-title">{route.title[language]}</h2>
              <p>{route.description[language]}</p>
            </div>
            {route.href === "#contact" ? (
              <a className={s.primary} href={route.href}>
                {route.link[language]} <ArrowDown aria-hidden="true" />
              </a>
            ) : (
              <Link className={s.primary} href={route.href}>
                {route.link[language]} <ArrowUpRight aria-hidden="true" />
              </Link>
            )}
          </section>
        </div>
      </div>
      <section className={s.routeAnswers} aria-labelledby="route-answers-title">
        <h2 id="route-answers-title">
          {language ? "Before you start" : "Antes de empezar"}
        </h2>
        <div>
          <details>
            <summary>
              {language ? "How do I choose a class?" : "¿Cómo elijo una clase?"}
            </summary>
            <p>
              {language
                ? "The Courses page lists level, meeting times and monthly prices. Check which group fits your schedule and contact us if you have questions."
                : "En Cursos puedes ver el nivel, los horarios y el precio mensual. Revisa qué grupo encaja con tu horario y escríbenos si tienes dudas."}
            </p>
          </details>
          <details>
            <summary>
              {language
                ? "Can I try a game first?"
                : "¿Puedo probar un juego primero?"}
            </summary>
            <p>
              {language
                ? "Yes. Visit Games to see what you can play as a guest."
                : "Sí. Visita Juegos para ver qué actividades puedes probar como visitante."}
            </p>
          </details>
          <details>
            <summary>
              {language
                ? "Where is my classwork?"
                : "¿Dónde están mis actividades?"}
            </summary>
            <p>
              {language
                ? "Sign in and open Classroom. Once you’ve been assigned a group, you’ll find your activities and materials there."
                : "Inicia sesión y abre Aula. Cuando tengas un grupo asignado, allí encontrarás tus actividades y materiales."}
            </p>
          </details>
        </div>
      </section>
    </>
  );
}

function Contact({ language: l }: { language: Language }) {
  const [submitted, setSubmitted] = useState(false);
  return (
    <section
      id="contact"
      className={s.contact}
      aria-labelledby="preview-contact-title"
    >
      <div className={s.contactIntro}>
        <h2 id="preview-contact-title">{l ? "Let’s talk." : "Hablemos."}</h2>
        <p>
          {l
            ? "Ask about a course, your account, or how to get started."
            : "Consulta sobre un curso, tu cuenta o cómo empezar."}
        </p>
      </div>
      <form
        className={s.contactForm}
        aria-labelledby="preview-form-title"
        onSubmit={(event) => {
          event.preventDefault();
          setSubmitted(true);
        }}
      >
        <h3 id="preview-form-title">
          {l ? "Send a message" : "Envía un mensaje"}
        </h3>
        <p id="preview-contact-hint">
          {l
            ? "Form preview. Messages are not sent."
            : "Vista previa del formulario. Los mensajes no se envían."}
        </p>
        <div className={s.fields}>
          <label>
            {l ? "Your name" : "Tu nombre"}
            <input name="name" autoComplete="name" required maxLength={120} />
          </label>
          <label>
            {l ? "Email address" : "Correo electrónico"}
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className={s.fieldWide}>
            {l ? "What is your question about?" : "¿Sobre qué es tu consulta?"}
            <select name="topic" required defaultValue="">
              <option value="" disabled>
                {l ? "Choose a topic" : "Elige un tema"}
              </option>
              <option value="classes">
                {l ? "Classes and schedules" : "Clases y horarios"}
              </option>
              <option value="books">
                {l ? "Learning materials" : "Materiales de estudio"}
              </option>
              <option value="account">
                {l ? "Account access" : "Acceso a mi cuenta"}
              </option>
              <option value="general">
                {l ? "Something else" : "Otra consulta"}
              </option>
            </select>
          </label>
          <label className={s.fieldWide}>
            {l ? "Your message" : "Tu mensaje"}
            <textarea name="message" rows={4} maxLength={3000} required />
          </label>
        </div>
        <button className={s.primary} aria-describedby="preview-contact-hint">
          {l ? "Preview submission" : "Probar el envío"}{" "}
          <ArrowRight aria-hidden="true" />
        </button>
        {submitted && (
          <p role="status">
            {l
              ? "Preview complete. Nothing was sent or saved."
              : "Prueba completada. No se envió ni se guardó ningún mensaje."}
          </p>
        )}
      </form>
    </section>
  );
}

const languageKey = "dallas-about-preview-language";
const languageEvent = "dallas-about-preview-language-change";
function subscribeLanguage(callback: () => void) {
  window.addEventListener(languageEvent, callback);
  return () => window.removeEventListener(languageEvent, callback);
}
function readLanguage() {
  const value = window.sessionStorage.getItem(languageKey);
  return value === "es" || value === "en" ? value : null;
}
function setLanguage(value: "es" | "en") {
  window.sessionStorage.setItem(languageKey, value);
  window.dispatchEvent(new Event(languageEvent));
}

const conceptContent = {
  "in-conversation": Conversation,
  "try-it": TryIt,
  "find-your-route": FindYourRoute,
};

export function AboutConcept({ concept }: { concept: AboutConceptId }) {
  const { locale } = useAccount();
  const language =
    useSyncExternalStore(subscribeLanguage, readLanguage, () => null) ?? locale;
  const languageIndex = language === "en" ? 1 : 0;
  const Content = conceptContent[concept];
  return (
    <PageShell>
      <div className={s.preview} lang={language} data-about-concept={concept}>
        <aside
          className={s.review}
          aria-label={
            languageIndex ? "Preview controls" : "Controles de vista previa"
          }
        >
          <div className={`${s.wrap} ${s.reviewInner}`}>
            <Link href="/about" className={s.original}>
              <ArrowLeft aria-hidden="true" />{" "}
              {languageIndex ? "Current About page" : "Página actual"}
            </Link>
            <nav
              aria-label={
                languageIndex ? "Design proposals" : "Propuestas de diseño"
              }
            >
              {aboutConcepts.map(({ id, name }) => (
                <Link
                  key={id}
                  href={`/design/about/${id}`}
                  aria-current={id === concept ? "page" : undefined}
                >
                  {name[languageIndex]}
                </Link>
              ))}
            </nav>
            <div
              className={s.languages}
              role="group"
              aria-label={
                languageIndex ? "Preview language" : "Idioma de la vista previa"
              }
            >
              <button
                type="button"
                aria-pressed={language === "es"}
                onClick={() => setLanguage("es")}
              >
                ES
              </button>
              <button
                type="button"
                aria-pressed={language === "en"}
                onClick={() => setLanguage("en")}
              >
                EN
              </button>
            </div>
          </div>
        </aside>
        <main className={s.wrap} aria-labelledby="preview-title">
          <Content language={languageIndex} />
          <Contact language={languageIndex} />
        </main>
      </div>
    </PageShell>
  );
}
