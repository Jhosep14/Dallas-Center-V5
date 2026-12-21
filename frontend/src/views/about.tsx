"use client";
import layout from "./style/about.module.css";
import { PageShell } from "@/views/modules/PageShell";
import Link from "next/link";
import { useState } from "react";
import { action } from "@/graphql/useResource";
import { mvc as m } from "@/styles/mvc";
import { useAccount } from "./components/AccountProvider";
import company from "./about/company-profile.json";
const covers = [
  ["gateway-a1", "Gateway A1"],
  ["voices-a2", "Voices A2"],
  ["voices-b1", "Voices B1"],
  ["ready-b2", "Ready for B2 First"],
  ["voices-c1", "Voices C1"],
  ["ready-c2", "Ready for C2 Proficiency"],
];
export function About() {
  const { locale, session } = useAccount(),
    [feedback, setFeedback] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const es = locale === "es";
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setError("");
    setFeedback("");
    setBusy(true);
    try {
      await action("/api/contact", Object.fromEntries(new FormData(form)));
      setFeedback(es ? "Tu mensaje se guardó." : "Your message was saved.");
      form.reset();
    } catch (error: any) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={`mvc-scope mvc-page ${layout.page}`}>
      <main className={m("about-page wrap")} aria-labelledby="about-heading">
        <div className={m("about-intro")}>
          <div>
            <h1 id="about-heading" className={m("page-title")}>
              {es ? "Nosotros" : "About us"}
            </h1>
            <p className={m("page-description mt-5")} data-company-description>
              {company.description}
            </p>
            <div className={layout.contactLinks}>
              <Link className={m("button button-accent")} href="/courses">
                {es ? "Ver horario de clases" : "View class schedule"}
              </Link>
              <a className={m("page-text-link")} href="#levels-heading">
                {es ? "Explorar niveles" : "Explore levels"}{" "}
                <span aria-hidden="true">↓</span>
              </a>
            </div>
          </div>
          <section
            className={m("about-contact")}
            aria-labelledby="about-contact-heading"
          >
            <h2 id="about-contact-heading" className={m("page-section-title")}>
              {es ? "Contacto" : "Contact us"}
            </h2>
            <dl>
              {[
                ["address", es ? "Dirección" : "Address"],
                ["phone", es ? "Teléfono" : "Phone"],
                ["email", es ? "Correo" : "Email"],
                ["hours", es ? "Horario" : "Hours"],
              ].map(([key, label]) => (
                <div key={key}>
                  <dt>{label}</dt>
                  <dd className="mvc-empty-detail" data-company-field={key}>
                    {company[key as keyof typeof company]}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
        <section
          className={m("about-learning")}
          aria-labelledby="learning-heading"
        >
          <h2 id="learning-heading" className={m("page-section-title")}>
            {es ? "Cómo funcionan las clases" : "How classes work"}
          </h2>
          <ol className={m("about-steps")} role="list">
            <li>
              <h3>{es ? "Compara grupos" : "Compare groups"}</h3>
              <p>
                {es
                  ? "Consulta los docentes, precios mensuales y horarios de tu nivel."
                  : "Compare teachers, monthly prices, and meeting times for your level."}
              </p>
            </li>
            <li>
              <h3>{es ? "Inicia sesión" : "Sign in"}</h3>
              <p>
                {es
                  ? "Usa tu cuenta. Un administrador te asignará a tu grupo."
                  : "Use your account. An administrator assigns your group."}
              </p>
            </li>
            <li>
              <h3>{es ? "Encuentra tu libro" : "Find your book"}</h3>
              <p>
                {es
                  ? "Abre el libro del curso asignado a tu grupo."
                  : "Open the course book assigned to your group."}
              </p>
            </li>
          </ol>
        </section>
        <div className={m("about-programme")}>
          <section
            className={m("about-levels")}
            aria-labelledby="levels-heading"
          >
            <h2 id="levels-heading" className={m("page-section-title")}>
              {es ? "Niveles de inglés" : "English levels"}
            </h2>
            <dl>
              <div>
                <dt>A1–A2</dt>
                <dd>
                  {es
                    ? "Construye tus bases y gana confianza con el inglés cotidiano."
                    : "Build your foundations and get comfortable with everyday English."}
                </dd>
              </div>
              <div>
                <dt>B1–B2</dt>
                <dd>
                  {es
                    ? "Desarrolla tus ideas y usa el inglés con más independencia."
                    : "Develop your ideas and use English with more independence."}
                </dd>
              </div>
              <div>
                <dt>C1–C2</dt>
                <dd>
                  {es
                    ? "Trabaja con detalles, matices y lenguaje más exigente."
                    : "Work with detail, nuance, and more demanding language."}
                </dd>
              </div>
            </dl>
          </section>
          <section
            className={m("about-bookshelf")}
            aria-labelledby="about-books-heading"
          >
            <h2 id="about-books-heading" className={m("page-section-title")}>
              {es ? "Libros del curso" : "Course books"}
            </h2>
            <div className={m("about-cover-grid")}>
              {covers.map(([file, title]) => (
                <img
                  key={file}
                  src={`/mvc/images/covers/${file}.webp`}
                  srcSet={`/mvc/images/covers/${file}-320.webp 320w, /mvc/images/covers/${file}.webp 640w`}
                  sizes="(max-width:480px) 80px, (max-width:850px) 105px,125px"
                  width={320}
                  height={440}
                  alt={title}
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
            {session && (
              <Link
                className={m("page-text-link mt-5 inline-block")}
                href="/books"
              >
                {es ? "Ver libros del curso" : "Browse course books"}
              </Link>
            )}
          </section>
        </div>
        <section
          id="contact"
          className={m("contact-page grid items-start gap-12")}
          aria-labelledby="contact-heading"
        >
          <section className={m("contact-intro")}>
            <h2 id="contact-heading" className={m("page-title")}>
              {es ? "Hablemos." : "Let’s talk."}
            </h2>
            <p className={m("page-description mt-6")}>
              {es
                ? "¿Tienes una pregunta sobre tu clase, tus libros o tu cuenta? Cuéntanos en qué necesitas ayuda."
                : "A question about your class, your books, or your account? Tell us what you need a hand with."}
            </p>
          </section>
          <section
            className={m("contact-form-panel")}
            aria-labelledby="message-heading"
          >
            <h3 id="message-heading" className={m("page-section-title")}>
              {es ? "Envía un mensaje." : "Send a message."}
            </h3>
            <p className={m("form-hint mt-3")}>
              {es
                ? "Si tu consulta es sobre una clase, incluye su nombre en el mensaje."
                : "If your question is about a class, include its name in your message."}
            </p>
            {error && (
              <p className={m("form-feedback mt-6")} role="alert">
                {error}
              </p>
            )}
            {feedback && (
              <p
                className={m("form-feedback form-feedback-success mt-6")}
                role="status"
              >
                {feedback}
              </p>
            )}
            <form className="mt-8 grid gap-6" onSubmit={submit}>
              <div className={m("form-field")}>
                <label htmlFor="contact-name">
                  {es ? "Tu nombre" : "Your name"}
                </label>
                <input
                  id="contact-name"
                  name="name"
                  autoComplete="name"
                  maxLength={120}
                  required
                />
              </div>
              <div className={m("form-field")}>
                <label htmlFor="contact-email">
                  {es ? "Correo electrónico" : "Email address"}
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
              </div>
              <div className={m("form-field")}>
                <label htmlFor="contact-topic">
                  {es
                    ? "¿Sobre qué es tu consulta?"
                    : "What is your question about?"}
                </label>
                <select
                  id="contact-topic"
                  name="topic"
                  defaultValue=""
                  required
                >
                  <option value="" disabled>
                    {es ? "Elige un tema" : "Choose a topic"}
                  </option>
                  <option value="classes">
                    {es ? "Clases y horarios" : "Classes and schedules"}
                  </option>
                  <option value="books">
                    {es ? "Libros y recursos" : "Books and resources"}
                  </option>
                  <option value="account">
                    {es ? "Acceso a mi cuenta" : "Account access"}
                  </option>
                  <option value="general">
                    {es ? "Otra consulta" : "Something else"}
                  </option>
                </select>
              </div>
              <div className={m("form-field")}>
                <label htmlFor="contact-message">
                  {es ? "Tu mensaje" : "Your message"}
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={6}
                  maxLength={3000}
                  required
                />
              </div>
              <button
                className={m("button button-accent justify-self-start")}
                disabled={busy}
              >
                {busy
                  ? es
                    ? "Guardando…"
                    : "Saving…"
                  : es
                    ? "Enviar mensaje"
                    : "Send message"}
              </button>
            </form>
          </section>
          <aside
            className={m("contact-help")}
            aria-labelledby="contact-help-heading"
          >
            <h3 id="contact-help-heading" className={m("page-section-title")}>
              {es ? "Un punto de partida." : "A quick place to start."}
            </h3>
            <details className="mt-6">
              <summary>
                {es
                  ? "¿Dónde encuentro mi horario?"
                  : "Where can I find my schedule?"}
              </summary>
              <p>
                <Link className={m("page-text-link")} href="/courses">
                  {es ? "Cursos" : "Courses"}
                </Link>{" "}
                ·{" "}
                {es
                  ? "Docentes, horarios y fechas del curso."
                  : "Teachers, meeting times and course dates."}
              </p>
            </details>
            <details>
              <summary>
                {es
                  ? "¿Dónde están los libros del curso?"
                  : "Where are the course books?"}
              </summary>
              <p>
                {session ? (
                  <Link className={m("page-text-link")} href="/books">
                    {es ? "Abrir biblioteca" : "Open library"}
                  </Link>
                ) : es ? (
                  "Inicia sesión para acceder a tus libros asignados."
                ) : (
                  "Sign in to access your assigned books."
                )}
              </p>
            </details>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default function AboutPage() {
  return (
    <PageShell>
      <About />
    </PageShell>
  );
}
