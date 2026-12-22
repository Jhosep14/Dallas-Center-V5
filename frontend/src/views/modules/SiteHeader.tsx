"use client";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cx } from "@/styles/cx";
import { AccountButton } from "@/views/components/AccountButton";
import { useAccount } from "@/views/components/AccountProvider";
import { useExamMode } from "@/views/test/ExamModeProvider";
import styles from "./header.module.css";
import { ThemeButton } from "./ThemeButton";

export function SiteHeader() {
  const { active } = useExamMode(),
    { session, locale } = useAccount(),
    [open, setOpen] = useState(false);
  const pathname = usePathname();
  if (active) return null;
  const es = locale === "es";
  const spanishHome = es && pathname === "/";
  const links = [
    ["/", es ? "Inicio" : "Home"],
    ["/about", es ? "Nosotros" : "About Us"],
    ["/courses", es ? "Cursos" : "Courses"],
    ["/path", "Path"],
    ["/games", es ? "Juegos" : "Games"],
    ...(session
      ? [
          ["/books", es ? "Libros" : "Books"],
          ["/test", spanishHome ? "Evaluación" : "Test"],
        ]
      : []),
    ...(session && ["student", "teacher", "admin"].includes(session.role)
      ? [["/classroom", es ? "Aula" : "Classroom"]]
      : []),
  ];
  return (
    <header className={cx(styles, "header-container")}>
      <Link
        href="/"
        className={cx(styles, "header-brand")}
        aria-label={spanishHome ? "Inicio" : "Home"}
      >
        <img
          className={styles.brandImage}
          src="/branding/logo.webp"
          alt={spanishHome ? "ENG4US Aprende inglés" : "ENG4US Learn English"}
          width={128}
          height={58}
        />
      </Link>
      <nav
        className={cx(styles, "header-nav", open && "header-nav-open")}
        id="main-navigation"
        aria-label={spanishHome ? "Navegación principal" : "Main navigation"}
      >
        <ul>
          {links.map(([path, title]) => (
            <li key={path}>
              <Link
                href={path}
                aria-current={pathname === path ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                {title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div className={cx(styles, "header-actions")}>
        <ThemeButton spanish={spanishHome} />
        <AccountButton spanishHome={spanishHome} />
        <button
          className={cx(styles, "menu-toggle")}
          aria-label={
            open
              ? spanishHome
                ? "Cerrar menú"
                : "Close menu"
              : spanishHome
                ? "Abrir menú"
                : "Open menu"
          }
          aria-controls="main-navigation"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
