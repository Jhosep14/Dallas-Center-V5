"use client";
import Link from "next/link";
import { useAccount } from "./components/AccountProvider";
import { BearTracker } from "./components/BearTracker";
import styles from "./style/home.module.css";
import { SiteFooter } from "./modules/SiteFooter";
import { SiteHeader } from "./modules/SiteHeader";
export default function HomePage() {
  const { session, locale } = useAccount();
  const es = locale === "es";
  return (
    <>
      <SiteHeader />
      <main>
        <section id="hero-section" className={styles.heroSection}>
          <div className={styles.heroVisual}>
            <BearTracker
              beeBoundaryId="hero-section"
              label={
                es
                  ? "Oso que sigue el cursor con la mirada. Usa las flechas para mover sus ojos."
                  : "A honey-loving bear following your cursor. Use arrow keys to move its eyes."
              }
            />
          </div>
          <div className={styles.heroContent}>
            <span className="mb-6 text-[0.75rem] font-bold tracking-[0.2em] [@media(max-width:640px)]:mb-4">
              DALLAS CENTER
            </span>
            <h1 className={styles.heroTitle}>
              {session
                ? es
                  ? `Bienvenido de nuevo, ${session.firstName || session.displayName}.`
                  : `Welcome back, ${session.firstName || session.displayName}.`
                : es
                  ? "Sigue tu curiosidad."
                  : "Follow your curiosity."}
            </h1>
            <p className={styles.heroDescription}>
              {es
                ? "Un poco de juego. Mucho por descubrir."
                : "A little play. A lot to discover."}
            </p>
            <Link href="/games" className={styles.heroButton}>
              {es ? "Comenzar" : "Get started"}
            </Link>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
