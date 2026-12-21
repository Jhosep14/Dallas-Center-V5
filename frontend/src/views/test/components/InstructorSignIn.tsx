"use client";

import { useState } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import styles from "@/views/style/test.module.css";

export function InstructorSignIn() {
  const { openAuth, session, logout } = useAccount();
  const [busy, setBusy] = useState(false);

  async function signIn() {
    setBusy(true);
    try {
      if (session) await logout();
      openAuth();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      className={styles.primaryBtn}
      type="button"
      onClick={signIn}
      disabled={busy}
    >
      {busy ? "Opening sign-in…" : session ? "Switch account" : "Sign in"}
    </button>
  );
}
