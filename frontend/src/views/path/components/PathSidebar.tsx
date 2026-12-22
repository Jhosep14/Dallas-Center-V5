"use client";

import {
  BookOpen,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  Home,
  Info,
  Menu,
  Route,
  School,
  X,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { AccountButton } from "@/views/components/AccountButton";
import { useAccount } from "@/views/components/AccountProvider";
import { ThemeButton } from "@/views/modules/ThemeButton";
import { useExamMode } from "@/views/test/ExamModeProvider";
import styles from "./path-sidebar.module.css";

interface NavEntry {
  href: string;
  label: string;
  Icon: LucideIcon;
}

export function PathSidebar() {
  const { active } = useExamMode();
  const { session, locale } = useAccount();
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  if (active) return null;

  const es = locale === "es";
  const links: NavEntry[] = [
    { href: "/", label: es ? "Inicio" : "Home", Icon: Home },
    { href: "/about", label: es ? "Nosotros" : "About Us", Icon: Info },
    { href: "/courses", label: es ? "Cursos" : "Courses", Icon: GraduationCap },
    { href: "/path", label: "Path", Icon: Route },
    { href: "/games", label: es ? "Juegos" : "Games", Icon: Gamepad2 },
    ...(session
      ? [
          { href: "/books", label: es ? "Libros" : "Books", Icon: BookOpen },
          { href: "/test", label: "Test", Icon: ClipboardCheck },
        ]
      : []),
    ...(session && ["student", "teacher", "admin"].includes(session.role)
      ? [{ href: "/classroom", label: es ? "Aula" : "Classroom", Icon: School }]
      : []),
  ];

  return (
    <aside
      className={styles.sidebar}
      aria-label={es ? "Navegación lateral" : "Sidebar navigation"}
    >
      <div className={styles.topRow}>
        <Link
          href="/"
          className={styles.brand}
          aria-label={es ? "Inicio" : "Home"}
        >
          <img
            className={styles.brandImage}
            src="/branding/logo.webp"
            alt={es ? "ENG4US Aprende inglés" : "ENG4US Learn English"}
            width={124}
            height={56}
          />
        </Link>
      </div>

      <nav
        id="path-navigation"
        className={`${styles.nav} ${open ? styles.navOpen : ""}`}
        aria-label={es ? "Navegación principal" : "Main navigation"}
      >
        <ul className={styles.navList}>
          {links.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className={styles.navLink}
                aria-current={pathname === href ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                <Icon size={18} strokeWidth={2.1} className={styles.navIcon} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className={styles.footerActions}>
        <div className={styles.actionRow}>
          <ThemeButton spanish={false} />
          <AccountButton spanishHome={false} />
        </div>
        <button
          type="button"
          className={styles.menuToggle}
          aria-label={
            open
              ? es
                ? "Cerrar menú"
                : "Close menu"
              : es
                ? "Abrir menú"
                : "Open menu"
          }
          aria-controls="path-navigation"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
    </aside>
  );
}
