"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { cx } from "@/styles/cx";
import styles from "./header.module.css";

const eventName = "dallas-center:theme-change";

function readDarkMode() {
  const saved = window.localStorage.getItem("theme");
  return (
    saved === "dark" ||
    (!saved && window.matchMedia("(prefers-color-scheme: dark)").matches)
  );
}

function subscribe(listener: () => void) {
  window.addEventListener(eventName, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(eventName, listener);
    window.removeEventListener("storage", listener);
  };
}

export function ThemeButton({ spanish }: { spanish: boolean }) {
  const dark = useSyncExternalStore(subscribe, readDarkMode, () => false);
  const label = dark
    ? spanish
      ? "Modo claro"
      : "Light Mode"
    : spanish
      ? "Modo oscuro"
      : "Dark Mode";
  const accessibleLabel = dark
    ? spanish
      ? "Cambiar a modo claro"
      : "Switch to light mode"
    : spanish
      ? "Cambiar a modo oscuro"
      : "Switch to dark mode";

  useEffect(() => {
    document.body.classList.toggle("dark", dark);
  }, [dark]);

  const handleToggle = () => {
    const next = !dark;
    window.localStorage.setItem("theme", next ? "dark" : "light");
    window.dispatchEvent(new Event(eventName));
  };

  return (
    <button
      id="toggle-dark-mode"
      type="button"
      className={cx(styles, "btn-mode")}
      onClick={handleToggle}
      aria-label={accessibleLabel}
    >
      {dark ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
      <span className={cx(styles, "mode-label")}>{label}</span>
    </button>
  );
}
