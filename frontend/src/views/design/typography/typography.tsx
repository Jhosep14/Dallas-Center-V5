"use client";
import Link from "next/link";
import { useState } from "react";
import styles from "./typography.module.css";

const roles = [
  ["hero", "Hero", "40–64", "Georgia · 400"],
  ["pageTitle", "Page title", "32–48", "Georgia · 400"],
  ["sectionTitle", "Section title", "24–28", "System sans · 600"],
  ["cardTitle", "Card / dialog title", "20", "System sans · 600"],
  ["lead", "Introduction", "18", "System sans · 400"],
  ["bodyText", "Body / entered values", "16", "System sans · 400"],
  ["action", "Navigation / actions", "16", "System sans · 600"],
  ["label", "Label / status", "14", "System sans · 600"],
  ["metadata", "Metadata / tables", "14", "System sans · 400"],
] as const;

export default function TypographyPreview() {
  const [es, setEs] = useState(false),
    [dark, setDark] = useState(true);
  return (
    <main
      className={styles.preview}
      data-theme={dark ? "dark" : "light"}
      lang={es ? "es" : "en"}
    >
      <div className={styles.wrap}>
        <nav className={styles.toolbar} aria-label="Preview controls">
          <Link href="/courses">
            {es ? "Volver al sitio" : "Back to the website"}
          </Link>
          <div className={styles.controls}>
            <button type="button" aria-pressed={es} onClick={() => setEs(!es)}>
              {es ? "English" : "Español"}
            </button>
            <button type="button" onClick={() => setDark(!dark)}>
              {dark
                ? es
                  ? "Modo claro"
                  : "Light mode"
                : es
                  ? "Modo oscuro"
                  : "Dark mode"}
            </button>
          </div>
        </nav>
        <header className={styles.intro}>
          <h1 className={styles.pageTitle}>
            {es ? "Propuesta de tipografía" : "Typography proposal"}
          </h1>
          <p className={styles.lead}>
            {es
              ? "Georgia para títulos; la tipografía sans del MVC para lectura y controles. Una escala coherente para todo Dallas Center."
              : "Georgia for titles; the MVC system sans for reading and controls. One consistent scale across Dallas Center."}
          </p>
          <p className={styles.bodyText}>
            {es
              ? "Solo esta vista previa usa la propuesta. Falta tu aprobación antes de aplicarla a las páginas. Se conservan la estructura, los colores, las ilustraciones, los logotipos y la presentación de juegos y exámenes."
              : "Only this preview uses the proposal. Your approval is needed before applying it to the pages. Structure, colors, illustrations, logos, and game and exam presentation stay as approved."}
          </p>
        </header>
        <section className={styles.roleList} aria-labelledby="scale-heading">
          <h2 id="scale-heading" className={styles.sectionTitle}>
            {es ? "Escala y funciones" : "Scale and roles"}
          </h2>
          {roles.map(([role, name, size, face]) => (
            <div className={styles.roleRow} key={role}>
              <div className={styles.metadata}>
                {name}
                <br />
                {size}px · {face}
              </div>
              <p className={styles[role]}>
                {role === "hero"
                  ? es
                    ? "Sigue tu curiosidad."
                    : "Follow your curiosity."
                  : role === "pageTitle"
                    ? es
                      ? "Tus clases"
                      : "Your classes"
                    : role === "sectionTitle"
                      ? es
                        ? "Aprende a tu ritmo"
                        : "Learn at your pace"
                      : role === "cardTitle"
                        ? "A2 Basic"
                        : role === "label"
                          ? es
                            ? "Nivel de inglés"
                            : "English level"
                          : role === "action"
                            ? es
                              ? "Abrir actividades"
                              : "Open classwork"
                            : role === "metadata"
                              ? es
                                ? "Martes · 18:00–19:30"
                                : "Tuesday · 18:00–19:30"
                              : es
                                ? "Encuentra las actividades, los materiales y las conversaciones de tu grupo."
                                : "Find your group’s classwork, materials, and conversations."}
              </p>
            </div>
          ))}
        </section>
        <section className={styles.samples} aria-labelledby="samples-heading">
          <h2 id="samples-heading" className={styles.sectionTitle}>
            {es ? "Ejemplos de uso" : "Examples across the website"}
          </h2>
          <article className={styles.sample}>
            <p className={styles.metadata}>
              Home ·{" "}
              {es
                ? "Nombre largo, sin recortar"
                : "Long name, without truncation"}
            </p>
            <h3 className={styles.hero}>
              {es
                ? "Bienvenida de nuevo, María Fernanda."
                : "Welcome back, María Fernanda."}
            </h3>
            <p className={styles.lead}>
              {es
                ? "Continúa explorando y aprendiendo."
                : "Keep exploring and learning."}
            </p>
          </article>
          <article className={styles.sample}>
            <p className={styles.metadata}>Courses · Classroom · About us</p>
            <h3 className={styles.pageTitle}>
              {es ? "Horario de clases" : "Class schedule"}
            </h3>
            <h4 className={styles.cardTitle}>B2 Intermediate</h4>
            <p className={styles.bodyText}>
              {es
                ? "Consulta los horarios semanales y encuentra los materiales de tu grupo."
                : "Check weekly meeting times and find the materials for your group."}
            </p>
            <p className={`${styles.metadata} ${styles.numbers}`}>
              2027 · $150.00 / {es ? "mes" : "month"} · 19:00–20:30
            </p>
          </article>
          <article className={styles.sample}>
            <p className={styles.metadata}>
              Classwork · {es ? "Lectura" : "Reading"}
            </p>
            <h3 className={styles.sectionTitle}>
              {es
                ? "Lee, responde y comparte tus ideas"
                : "Read, respond, and share your ideas"}
            </h3>
            <p className={styles.bodyText}>
              {es
                ? "Lee el material de la unidad. Identifica la idea principal y elige dos ejemplos que apoyen tu respuesta. Escribe con tus propias palabras y comprueba tu trabajo antes de enviarlo. Puedes volver a leer las instrucciones mientras preparas tu respuesta."
                : "Read the unit’s material. Identify its main idea and choose two examples that support your answer. Write in your own words and check your work before submitting it. You can return to the instructions while preparing your response."}
            </p>
          </article>
          <article className={styles.sample}>
            <p className={styles.metadata}>
              Settings · {es ? "Formularios y paneles" : "Forms and dashboards"}
            </p>
            <h3 className={styles.cardTitle}>
              {es ? "Tu cuenta" : "Your account"}
            </h3>
            <label className={styles.field}>
              <span className={styles.label}>
                {es ? "Nombre completo" : "Full name"}
              </span>
              <input
                className={styles.bodyText}
                defaultValue="María Fernanda García"
              />
            </label>
            <p className={styles.metadata}>
              {es
                ? "Ejemplo visual: este formulario no guarda datos."
                : "Visual sample: this form does not save data."}
            </p>
            <button type="button" className={styles.sampleButton} disabled>
              {es ? "Guardar cambios" : "Save changes"}
            </button>
          </article>
          <article className={styles.sample}>
            <p className={styles.metadata}>Books · Games · Test</p>
            <h3 className={styles.cardTitle}>
              {es ? "Texto de apoyo coherente" : "Consistent supporting text"}
            </h3>
            <p className={styles.bodyText}>
              {es
                ? "Los títulos del catálogo, las instrucciones y los estados pueden compartir estas funciones. Las letras de los tableros, los teclados, los logotipos y el formato del examen requieren una revisión independiente antes de cualquier cambio."
                : "Catalog titles, instructions, and status text can share these roles. Board letters, keyboards, logos, and the exam format require a separate review before any change."}
            </p>
          </article>
        </section>
        <p className={styles.bodyText}>
          {es
            ? "Criterios: cuerpo de 16px; metadatos de 14px; lectura de 60–65 caracteres por línea; títulos adaptables; pesos 400, 600 y 700; sin descargar nuevas fuentes."
            : "Criteria: 16px body; 14px metadata; 60–65 characters per line for reading; responsive titles; weights 400, 600, and 700; no new font downloads."}
        </p>
      </div>
    </main>
  );
}
