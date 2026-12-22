"use client";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, ArrowRight, Headphones, Mic } from "lucide-react";
import { PageShell } from "@/views/modules/PageShell";
import { useAccount } from "@/views/components/AccountProvider";
import { useEffect, useState } from "react";
import { requestGraphQL } from "@/graphql/core-client";
import type { AssessmentUnit } from "../../../../../shared/activities/assessment";
import s from "./assessment.module.css";

export default function Assessment() {
  const { locale } = useAccount();
  const es = locale === "es";
  const [units, setUnits] = useState<AssessmentUnit[]>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    requestGraphQL(
      "query AssessmentUnits { assessmentUnits { level number name activities { skill title description { en es } href image portrait } } }",
      {},
      { signal: controller.signal },
    )
      .then((result) => {
        if (!result.data?.assessmentUnits) throw Error("Unavailable");
        if (!controller.signal.aborted) setUnits(result.data.assessmentUnits);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [retry]);
  const skills = {
    speaking: es ? "Expresión oral" : "Speaking",
    listening: es ? "Comprensión auditiva" : "Listening",
  };
  return (
    <PageShell>
      <main className={s.page}>
        <Link href="/games" className={s.back}>
          <ArrowLeft size={17} />
          {es ? "Juegos" : "Games"}
        </Link>
        <h1>Assessment</h1>
        <p className={s.intro}>
          {es
            ? "Elige una actividad. Al terminar, revisa tus respuestas y practica lo que te resulte difícil."
            : "Choose an activity. When you finish, review your answers and practise anything you found difficult."}
        </p>
        {error ? (
          <div role="alert">
            {es
              ? "No se pudieron cargar las actividades."
              : "Activities could not be loaded."}{" "}
            <button
              className={s.start}
              onClick={() => {
                setError(false);
                setRetry((n) => n + 1);
              }}
            >
              {es ? "Reintentar" : "Retry"}
            </button>
          </div>
        ) : !units ? (
          <p role="status">
            {es ? "Cargando actividades…" : "Loading activities…"}
          </p>
        ) : (
          units.map((unit) => (
            <section className={s.unit} key={unit.level + unit.number}>
              <h2>
                <span>
                  {unit.level} · {es ? "Unidad" : "Unit"} {unit.number}
                </span>
                <span lang="en">{unit.name}</span>
              </h2>
              <div className={s.activities}>
                {unit.activities.map((activity) => {
                  const Icon = activity.skill === "speaking" ? Mic : Headphones;
                  return (
                    <Link
                      key={activity.href}
                      href={activity.href}
                      className={s.activity}
                    >
                      <div className={s.art}>
                        <Image
                          src={activity.image}
                          width={680}
                          height={380}
                          alt=""
                        />
                        {activity.portrait && (
                          <Image
                            src={activity.portrait}
                            width={290}
                            height={362}
                            alt=""
                          />
                        )}
                      </div>
                      <div className={s.description}>
                        <span>
                          <Icon size={17} aria-hidden="true" />
                          {skills[activity.skill]}
                        </span>
                        <h3 lang="en">{activity.title}</h3>
                        <p>{activity.description[es ? "es" : "en"]}</p>
                      </div>
                      <span className={s.start}>
                        {es ? "Empezar" : "Start"}
                        <ArrowRight size={18} />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </main>
    </PageShell>
  );
}
