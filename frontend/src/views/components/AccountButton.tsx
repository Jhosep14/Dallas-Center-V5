"use client";
import layout from "./account-button.module.css";
import Link from "next/link";
import { useRef, useState } from "react";
import { mvc as m } from "@/styles/mvc";
import { useAccount } from "./AccountProvider";
export function AccountButton({ spanishHome }: { spanishHome: boolean }) {
  const { session, openAuth, logout, locale, t } = useAccount(),
    popover = useRef<HTMLDivElement>(null),
    [logoutFailed, setLogoutFailed] = useState(false);
  const es = locale === "es";
  if (!session)
    return (
      <div className={`mvc-scope mvc-account-control ${layout.control}`}>
        <button
          className={m("login-trigger inline-flex items-center")}
          onClick={openAuth}
        >
          {es ? "Iniciar sesión" : "Sign in"}
        </button>
      </div>
    );
  const hide = () => popover.current?.hidePopover();
  const link = (href: string, label: string) => (
    <Link href={href} role="menuitem" onClick={hide}>
      {label}
    </Link>
  );
  return (
    <div className={`mvc-scope mvc-account-control ${layout.control}`}>
      <button
        type="button"
        className={m("account-trigger")}
        popoverTarget="login-menu"
        aria-label={es ? "Menú de cuenta" : "Account menu"}
      >
        <svg
          className="size-5"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth="1.5"
          aria-hidden="true"
        >
          <circle cx="12" cy="6" r="4" />
          <path d="M19.9975 18C20 17.8358 20 17.669 20 17.5C20 15.0147 16.4183 13 12 13C7.58172 13 4 15.0147 4 17.5C4 19.9853 7.58172 22 12 22C14.231 22 15.8398 21.8433 17 21.5634" />
        </svg>
      </button>
      <div
        ref={popover}
        id="login-menu"
        className={m("account-popover")}
        popover="auto"
        role="menu"
        aria-label={es ? "Tu cuenta" : "Your account"}
      >
        <p className="mvc-account-popover-title">
          {es ? "Tu cuenta" : "Your Account"}
        </p>
        {session.role === "teacher" &&
          link(
            "/teacher-dashboard",
            es ? "Panel del docente" : "Teacher dashboard",
          )}
        {session.role === "admin" && (
          <>
            {link(
              "/admin-dashboard",
              es ? "Panel de administración" : "Admin dashboard",
            )}
            {link(
              "/admin-console",
              spanishHome ? "Consola de desarrollo" : "Developer Console",
            )}
          </>
        )}
        {["teacher", "admin"].includes(session.role) &&
          link(
            "/test/dashboard",
            spanishHome ? "Panel de evaluaciones" : "Testing dashboard",
          )}
        {link("/dashboard/settings", es ? "Configuración" : "Settings")}
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            setLogoutFailed(false);
            try {
              await logout();
            } catch {
              setLogoutFailed(true);
            }
          }}
        >
          <button type="submit" role="menuitem">
            {es ? "Cerrar sesión" : "Sign out"}
          </button>
          {logoutFailed && <p role="alert">{t("Unable to sign out.")}</p>}
        </form>
      </div>
    </div>
  );
}
