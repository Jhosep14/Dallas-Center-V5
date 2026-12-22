import { useEffect, useRef } from "react";
import type { Detail, Profile } from "../../../../shared/activities/role-play";
import { fields } from "../../../../shared/activities/role-play";
import { BriefcaseBusiness, Phone, Smile } from "lucide-react";
import s from "./role-id.module.css";

function Portrait({ person }: { person: Profile }) {
  return (
    <span
      aria-hidden="true"
      className={s.photo}
      style={{
        backgroundPosition:
          (person.portrait % 2 ? "100%" : "0%") +
          " " +
          (person.portrait > 1 ? "100%" : "0%"),
      }}
    />
  );
}

function Emblem() {
  return (
    <svg
      className={s.emblem}
      viewBox="0 0 36 32"
      aria-hidden="true"
      fill="none"
    >
      <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        {Array.from({ length: 11 }, (_, i) => (
          <path
            d="M18 8V3"
            key={i}
            transform={"rotate(" + (i - 5) * 17 + " 18 18)"}
          />
        ))}
        <path d="M3 21Q6 19 10 21T18 21T26 21T34 21M7 26Q10 24 14 26T22 26T30 26" />
      </g>
      <path d="M10 17.5a8 8 0 0116 0" fill="currentColor" />
    </svg>
  );
}

function Sunrise() {
  return (
    <svg
      className={s.sunrise}
      viewBox="0 0 460 170"
      aria-hidden="true"
      fill="none"
    >
      <circle cx="364" cy="25" r="38" fill="#ffc170" />
      <circle cx="364" cy="25" r="42" stroke="#d28d50" strokeWidth=".55" />
      <path
        d="M158 58C238 48 253 6 305 23S382 30 406 20L460 4V121Z"
        fill="#cee7db"
      />
      <path
        d="M170 62C239 53 253 19 328 39S426 19 468 13V112Z"
        fill="#99d6c8"
      />
      {Array.from({ length: 22 }, (_, i) => (
        <path
          key={i}
          d={
            "M132 " +
            (61 + i * 0.8) +
            " C236 " +
            (62 + i * 1.5) +
            " 252 " +
            (14 + i * 2) +
            " 322 " +
            (40 + i * 1.65) +
            " S404 " +
            (22 + i * 3.3) +
            " 469 " +
            (15 + i * 3.7)
          }
          stroke="#38888a"
          strokeWidth=".7"
          opacity=".7"
        />
      ))}
      <path
        d="M125 53C245 42 265 76 347 61S431 45 466 63V175H122Z"
        fill="#fbf9f0"
      />
      <path
        d="M277 10q5 -2 10 3q3 -6 9 -6 M303 18q4 0 7 3q2 -4 7 -5"
        stroke="#1d515b"
        strokeLinecap="round"
        strokeWidth="1.45"
      />
    </svg>
  );
}

type Props = { person: Profile; level: string };
export function RoleId({ person, level }: Props) {
  const card = useRef<HTMLElement>(null);

  // Names and jobs can change independently of the artwork. Shrink only
  // overflowing values when a card opens or changes width.
  useEffect(() => {
    const node = card.current!;
    const values = Array.from(node.querySelectorAll<HTMLElement>("h3, dd"));
    function fit() {
      if (!node.clientWidth) return;
      for (const el of values) el.style.removeProperty("font-size");
      const sizes = values.map((el) =>
        el.scrollWidth > el.clientWidth
          ? (parseFloat(getComputedStyle(el).fontSize) * (el.clientWidth - 1)) /
            el.scrollWidth
          : 0,
      );
      values.forEach((el, i) => {
        if (sizes[i]) el.style.fontSize = sizes[i] + "px";
      });
    }
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    document.fonts.addEventListener("loadingdone", fit);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", fit);
    };
  }, [person]);

  function field(key: Detail) {
    const icons: Partial<Record<Detail, typeof Smile>> = {
      mood: Smile,
      job: BriefcaseBusiness,
      phone: Phone,
    };
    const Icon = icons[key];
    return (
      <div key={key} className={s.field} data-field={key}>
        <dt>
          {Icon && <Icon aria-hidden="true" />}
          {fields[key]}
        </dt>
        <dd>{person[key]}</dd>
      </div>
    );
  }
  return (
    <div className={s.landscape}>
      <article
        ref={card}
        className={s.id}
        aria-label={"Role-play ID for " + person.name}
      >
        <Sunrise />
        <header className={s.head}>
          <Emblem /> Role-play ID
          <span>
            {level} <b> / </b>
            {person.id}
          </span>
        </header>
        <div className={s.photoFrame}>
          <Portrait person={person} />
        </div>
        <h3 className={s.name}>{person.name}</h3>
        <dl className={s.places}>
          {field("origin")}
          {field("nationality")}
          {field("home")}
          {field("city")}
        </dl>
        <dl className={s.contact}>
          {field("mood")}
          {field("job")}
          {field("phone")}
        </dl>
      </article>
    </div>
  );
}
