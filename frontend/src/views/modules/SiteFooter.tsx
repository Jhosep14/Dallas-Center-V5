"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./footer.module.css";
import { useAccount } from "@/views/components/AccountProvider";
import { useExamMode } from "@/views/test/ExamModeProvider";
const socials = [
  ["twitter", "Twitter / X"],
  ["facebook", "Facebook"],
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
  ["tiktok", "TikTok"],
];
export function SiteFooter() {
  const { active } = useExamMode(),
    { session, locale, openAuth } = useAccount();
  const spanishHome = usePathname() === "/" && locale === "es";
  if (active) return null;
  const es = locale === "es",
    classAccess =
      session && ["student", "teacher", "admin"].includes(session.role);
  return (
    <div>
      <footer id="footer" className={styles.footer}>
        <div className={styles.container}>
          <div className="mvc-footer-col mvc-footer-brand">
            <nav
              className="mvc-social-icons"
              aria-label={es ? "Redes sociales" : "Social media"}
            >
              {socials.map(([id, label]) => (
                <a key={id} href="#" aria-label={label}>
                  <svg width="22" height="22" aria-hidden="true">
                    <use href={`/sprite.svg#${id}`} />
                  </svg>
                </a>
              ))}
            </nav>
            <div className="flex flex-col gap-[0.2rem]">
              <span className="text-[1.1rem] font-bold [font-family:Playfair_Display,serif]">
                Dallas Center Group
              </span>
            </div>
          </div>
          <nav
            className="mvc-footer-col"
            aria-label={spanishHome ? "Enlaces del aula" : "Classroom links"}
          >
            <h3>{es ? "Clases y aprendizaje" : "Classroom Links"}</h3>
            <ul>
              <li>
                <Link href="/courses">
                  {es ? "Horario de clases" : "Class schedule"}
                </Link>
              </li>
              <li>
                <Link href="/about#levels-heading">
                  {es ? "Niveles de inglés" : "English levels"}
                </Link>
              </li>
              <li>
                <Link href="/path">Path</Link>
              </li>
              <li>
                <Link href="/games">{es ? "Juegos" : "Games"}</Link>
              </li>
              {classAccess && (
                <li>
                  <Link href="/classroom">{es ? "Aula" : "Classroom"}</Link>
                </li>
              )}
              {session && (
                <>
                  <li>
                    <Link href="/books">
                      {es ? "Libros del curso" : "Course books"}
                    </Link>
                  </li>
                  <li>
                    <Link href="/test">
                      {spanishHome ? "Evaluación" : "Test"}
                    </Link>
                  </li>
                </>
              )}
            </ul>
          </nav>
          <nav
            className="mvc-footer-col"
            aria-label={spanishHome ? "Enlaces del sitio web" : "Website links"}
          >
            <h3>{es ? "Sitio web" : "Website"}</h3>
            <ul>
              <li>
                <Link href="/">{es ? "Inicio" : "Home"}</Link>
              </li>
              <li>
                <Link href="/about">{es ? "Nosotros" : "About us"}</Link>
              </li>
              <li>
                <Link href="/about#contact">
                  {es ? "Contacto" : "Contact Us"}
                </Link>
              </li>
              {!session && (
                <li>
                  <button
                    type="button"
                    className={styles.signIn}
                    onClick={openAuth}
                  >
                    {es ? "Iniciar sesión" : "Sign in"}
                  </button>
                </li>
              )}
            </ul>
          </nav>
          {session && (
            <nav
              className="mvc-footer-col"
              aria-label={
                spanishHome ? "Enlaces de la cuenta" : "Account links"
              }
            >
              <h3>{es ? "Cuenta" : "Account"}</h3>
              <ul>
                {session.role === "teacher" && (
                  <li>
                    <Link href="/teacher-dashboard">
                      {es ? "Panel del docente" : "Teacher dashboard"}
                    </Link>
                  </li>
                )}
                {session.role === "admin" && (
                  <>
                    <li>
                      <Link href="/admin-dashboard">
                        {es ? "Panel de administración" : "Admin dashboard"}
                      </Link>
                    </li>
                    <li>
                      <Link href="/admin-console">
                        {spanishHome
                          ? "Consola de desarrollo"
                          : "Developer Console"}
                      </Link>
                    </li>
                  </>
                )}
                {["teacher", "admin"].includes(session.role) && (
                  <li>
                    <Link href="/test/dashboard">
                      {spanishHome
                        ? "Panel de evaluaciones"
                        : "Testing dashboard"}
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/dashboard/settings">
                    {es ? "Configuración de cuenta" : "Account settings"}
                  </Link>
                </li>
              </ul>
            </nav>
          )}
          <nav
            className="mvc-footer-col"
            aria-label={spanishHome ? "Páginas legales" : "Legal pages"}
          >
            <h3>{es ? "Información legal" : "Legal"}</h3>
            <ul>
              <li>
                <Link href="/copyright">
                  {spanishHome ? "Derechos de autor" : "Copyright"}
                </Link>
              </li>
              <li>
                <Link href="/terms">
                  {es ? "Términos de servicio" : "Terms of Service"}
                </Link>
              </li>
              <li>
                <Link href="/privacy">
                  {es ? "Política de privacidad" : "Privacy Policy"}
                </Link>
              </li>
            </ul>
            <small>© {new Date().getFullYear()} Dallas Center Group</small>
          </nav>
        </div>
      </footer>
    </div>
  );
}
