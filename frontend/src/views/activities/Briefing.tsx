import { useEffect, useRef, type ReactNode } from "react";
import { ArrowRight, X, ShieldCheck } from "lucide-react";
import type { Brief } from "../../../../shared/activities/role-play";
import s from "./briefing.module.css";

export function Briefing({
  brief,
  identity,
  actionNote,
  onBegin,
  onClose,
}: {
  brief: Brief;
  identity?: ReactNode;
  actionNote?: string;
  onBegin: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      lang="en"
      className={s.dialog}
      ref={dialog}
      aria-labelledby="intro-title"
      onCancel={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close objectives"
        className={s.close}
      >
        <X size={20} />
      </button>
      <div className={s.panel}>
        {identity && <div className={s.identity}>{identity}</div>}
        <section className={s.info}>
          <div className={s.meta}>
            {brief.level} · Unit {brief.unit} · {brief.skill}
          </div>
          <h2 id="intro-title">{brief.title}</h2>
          <p>{brief.situation}</p>
          <h3>Activity objectives</h3>
          <ol>
            {brief.objectives.map((o, i) => (
              <li key={o.title}>
                <span>{i + 1}</span>
                <div>
                  <strong>{o.title}</strong>
                  <p>{o.text}</p>
                </div>
              </li>
            ))}
          </ol>
          {brief.note && (
            <div className={s.note}>
              <ShieldCheck size={19} />
              {brief.note}
            </div>
          )}
          <button className={s.start} type="button" onClick={onBegin}>
            {brief.action}
            <ArrowRight size={19} />
          </button>
          {actionNote && <small className={s.disclosure}>{actionNote}</small>}
        </section>
      </div>
    </dialog>
  );
}
