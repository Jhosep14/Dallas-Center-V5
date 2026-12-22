"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useAccount } from "@/views/components/AccountProvider";
import { PageShell } from "@/views/modules/PageShell";
import styles from "./evaluation.module.css";

const UNIT_META: Record<
  number,
  { title: string; imageSrc: string; color: string }
> = {
  1: {
    title: "Hello",
    imageSrc: "/assets/path/evaluations/unit-1-hello.png",
    color: "#d97706",
  },
  2: {
    title: "My home",
    imageSrc: "/assets/path/evaluations/unit-2-my-home.png",
    color: "#1d7f63",
  },
  3: {
    title: "My stuff",
    imageSrc: "/assets/path/evaluations/unit-3-my-stuff.png",
    color: "#1e7e8c",
  },
  4: {
    title: "Habits",
    imageSrc: "/assets/path/evaluations/unit-4-habits.png",
    color: "#c24136",
  },
};

export default function PathEvaluationView({
  unitNumber,
  level,
}: {
  unitNumber: number;
  level: string;
}) {
  const { locale } = useAccount();
  const es = locale === "es";
  const meta = UNIT_META[unitNumber] ?? {
    title: es ? `Sección ${unitNumber}` : `Section ${unitNumber}`,
    imageSrc: UNIT_META[1].imageSrc,
    color: "#d97706",
  };

  return (
    <PageShell>
      <main className={styles.page}>
        <section className={styles.card}>
          <img
            src={meta.imageSrc}
            alt={meta.title}
            width={164}
            height={164}
            className={styles.art}
          />
          <span className={styles.eyebrow} style={{ color: meta.color }}>
            {es
              ? `Evaluación · ${level} · Sección ${unitNumber}`
              : `Evaluation · ${level} · Section ${unitNumber}`}
          </span>
          <h1 className={styles.title}>{meta.title}</h1>
          <p className={styles.copy}>
            {es
              ? "Aquí se conectará la evaluación específica de esta sección según el syllabus. También puedes acceder ahora a la sala de evaluaciones."
              : "This section's syllabus evaluation will connect here. You can also open the Test workspace right now."}
          </p>
          <div className={styles.actions}>
            <Link
              href="/test"
              className={styles.primary}
              style={{ backgroundColor: meta.color }}
            >
              {es ? "Ir a Evaluación (Test)" : "Open Test"}
            </Link>
            <Link href="/path" className={styles.secondary}>
              <ArrowLeft size={16} aria-hidden="true" />
              {es ? "Volver al camino" : "Back to path"}
            </Link>
          </div>
        </section>
      </main>
    </PageShell>
  );
}
