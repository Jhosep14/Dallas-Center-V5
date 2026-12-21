"use client";
import layout from "./auth-dialog.module.css";
import { X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAccount } from "./AccountProvider";

export function AuthDialog({
  localizeUnknownErrors = false,
}: {
  localizeUnknownErrors?: boolean;
}) {
  const { closeAuth, login, signup, startGoogleAuth, locale, t } = useAccount();
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin"),
    [error, setError] = useState(() =>
      typeof window === "undefined"
        ? ""
        : new URLSearchParams(location.search).get("authError") || "",
    ),
    [busy, setBusy] = useState(false);
  const es = locale === "es";
  let displayedError = error;
  if (error && es && localizeUnknownErrors) {
    const translatedError = t(error);
    if (error === "Incorrect email/username or password.") {
      displayedError = "El correo, el usuario o la contraseña son incorrectos.";
    } else if (
      translatedError !== error ||
      error === "Las contraseñas no coinciden."
    ) {
      displayedError = translatedError;
    } else {
      displayedError =
        mode === "signin"
          ? "No se pudo iniciar sesión. Inténtalo de nuevo."
          : "No se pudo crear la cuenta. Inténtalo de nuevo.";
    }
  }
  useEffect(() => {
    const modal = dialog.current;
    if (!modal) return;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    modal.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      modal.close();
      document.body.style.overflow = previousOverflow;
      if (
        previousFocus instanceof HTMLElement &&
        previousFocus.isConnected &&
        document.activeElement === document.body
      ) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const f = Object.fromEntries(new FormData(e.currentTarget));
    const email = String(f.email).trim();
    try {
      if (mode === "signin")
        await login({
          usernameOrEmail: email,
          password: String(f.password),
        });
      else {
        if (f.password !== f.confirm)
          throw new Error(
            es ? "Las contraseñas no coinciden." : "Passwords do not match.",
          );
        await signup({
          name: String(f.name),
          email: String(f.email),
          username: String(f.username),
          password: String(f.password),
        });
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className={layout.dialog}
      aria-labelledby="auth-title"
      onCancel={(event) => {
        event.preventDefault();
        closeAuth();
      }}
    >
      <button
        type="button"
        className={[layout.icon, layout.close].join(" ")}
        onClick={closeAuth}
        aria-label={es ? "Cerrar" : "Close"}
      >
        <X size={22} />
      </button>
      <img
        src="/branding/logo.webp"
        alt={
          es && localizeUnknownErrors
            ? "ENG4US Aprende inglés"
            : "ENG4US Learn English"
        }
        width={144}
        height={66}
      />
      <h2 id="auth-title">
        {mode === "signin"
          ? es
            ? "Bienvenido de nuevo"
            : "Welcome back"
          : es
            ? "Crea tu cuenta"
            : "Create your account"}
      </h2>
      <p>
        {mode === "signin"
          ? es
            ? "Ingresa para continuar aprendiendo."
            : "Sign in to keep learning."
          : es
            ? "Empieza con tu perfil de aprendizaje."
            : "Start with your learner profile."}
      </p>
      <button
        type="button"
        className="button button-outline full"
        onClick={startGoogleAuth}
        disabled={busy}
      >
        {es ? "Continuar con Google" : "Continue with Google"}
      </button>
      <p className={layout.divider}>
        {es ? "o con tu correo" : "or use your email"}
      </p>
      <form onSubmit={submit} className="form-grid">
        {mode === "signup" && (
          <>
            <label className="field">
              {es ? "Nombre completo" : "Full name"}
              <input name="name" autoComplete="name" required minLength={2} />
            </label>
            <label className="field">
              {es ? "Usuario" : "Username"}
              <input
                name="username"
                autoComplete="username"
                minLength={3}
                maxLength={24}
                required
              />
            </label>
          </>
        )}
        <label className="field">
          {mode === "signin"
            ? es
              ? "Correo o usuario"
              : "Email or username"
            : es
              ? "Correo electrónico"
              : "Email address"}
          <input
            name="email"
            type={mode === "signin" ? "text" : "email"}
            autoComplete="username"
            required
          />
        </label>
        <label className="field">
          {es ? "Contraseña" : "Password"}
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={1024}
            autoComplete={
              mode === "signin" ? "current-password" : "new-password"
            }
            required
          />
        </label>
        {mode === "signup" && (
          <label className="field">
            {es ? "Repite tu contraseña" : "Confirm password"}
            <input
              name="confirm"
              type="password"
              minLength={8}
              autoComplete="new-password"
              required
            />
          </label>
        )}
        {displayedError && (
          <p className="feedback error" role="alert">
            {displayedError}
          </p>
        )}
        <button type="submit" className="button full" disabled={busy}>
          {busy
            ? es
              ? "Guardando…"
              : "Please wait…"
            : mode === "signin"
              ? es
                ? "Iniciar sesión"
                : "Sign in"
              : es
                ? "Crear cuenta"
                : "Create account"}
        </button>
      </form>
      <button
        type="button"
        className="text-button"
        disabled={busy}
        onClick={() => {
          setMode(mode === "signin" ? "signup" : "signin");
          setError("");
        }}
      >
        {mode === "signin"
          ? es
            ? "¿No tienes cuenta? Regístrate"
            : "New here? Create an account"
          : es
            ? "¿Ya tienes cuenta? Inicia sesión"
            : "Already registered? Sign in"}
      </button>
    </dialog>
  );
}
