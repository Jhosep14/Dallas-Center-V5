"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Captions,
  Check,
  CircleStop,
  Flag,
  IdCard,
  Luggage,
  MapPin,
  Mic,
  RefreshCcw,
  RotateCcw,
  Send,
  Square,
  Volume2,
  X,
} from "lucide-react";
import {
  advance,
  begin,
  pending,
  type Attempt,
  type Goal,
  type Activity,
} from "../../../../../shared/activities/speaking";
import { introductions } from "../../../../../shared/activities/introductions";
import { requestGraphQL } from "@/graphql/core-client";
import { Dialogue } from "../dialogue";
import { Speech } from "../speech";
import { Sophie } from "./Sophie";
import s from "./vacation.module.css";

import type {
  Brief,
  RoleGroup,
  RolePlay,
} from "../../../../../shared/activities/role-play";
import { RoleId } from "../RoleId";
import { Briefing } from "../Briefing";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";

type Phase =
  | "intro"
  | "loading"
  | "speaking"
  | "ready"
  | "recording"
  | "thinking"
  | "review";
const clip = (key: string) => "/assets/vacation/warm/" + key + ".mp3";

function Feedback({
  attempt,
  reset,
  goals,
  brief,
}: {
  brief: Brief;
  attempt: Attempt;
  reset: () => void;
  goals: Goal[];
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const covered = goals.filter((g) =>
    ["sentence", "short"].includes(attempt.answers[g.id]),
  );
  return (
    <section className={s.feedback}>
      <p className={s.tag}>
        {brief.level} · Unit {brief.unit} · {brief.skill} review
      </p>
      <h1 tabIndex={-1} ref={heading}>
        {covered.length === goals.length
          ? "Great conversation!"
          : "Your conversation"}
      </h1>
      <p>
        You shared{" "}
        <b>
          {covered.length} of {goals.length}
        </b>{" "}
        details from your ID card.
      </p>
      {brief.objectives.map((o) => {
        const items = goals.filter((g) => o.goals.includes(g.id));
        const n = covered.filter((g) => o.goals.includes(g.id)).length;
        return (
          <section key={o.title} className={s.objectiveResult}>
            <h3>
              {o.title}
              <span>
                {n} / {items.length}
              </span>
            </h3>
            <ul>
              {items.map((g) => {
                const result = attempt.answers[g.id],
                  ok = result === "sentence" || result === "short";
                return (
                  <li key={g.id} data-ok={ok}>
                    <div>
                      {ok ? <Check size={18} /> : <RotateCcw size={16} />}
                      <b>{g.label}</b>
                      <span>
                        {result === "sentence"
                          ? "Complete"
                          : result === "short"
                            ? "Short answer accepted"
                            : result === "unconfirmed"
                              ? "Not confirmed"
                              : "Not covered"}
                      </span>
                    </div>
                    {result !== "sentence" && (
                      <p>
                        {ok ? "Try a full sentence" : "Practice saying"}{" "}
                        <strong>“{g.example}”</strong>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <button className={s.primary} onClick={reset}>
        <RefreshCcw size={18} />
        Try again
      </button>
      <Link className={s.link} href="/games/assessment">
        Back to Assessment
      </Link>
    </section>
  );
}

type Assignment = {
  group: RoleGroup;
  activity: Activity;
  scenario: RolePlay;
};

const assignmentQuery = `query VacationAssessment($group: RoleGroup!) {
  vacationAssessment(group: $group) {
    lines { id text }
    goals { id label value example fact sentence fragment }
    profile { id portrait name mood origin home nationality city job phone }
    brief { level unit skill title situation objectives { title text goals } note action }
  }
}`;

export default function Vacation() {
  const [assignment, setAssignment] = useState<Assignment>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  // Assignment happens once per explicit draw. Audio retries use this same identity.
  async function draw(group: RoleGroup) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setAssignment(undefined);
    setBusy(true);
    setError(false);
    try {
      const result = await requestGraphQL(
        assignmentQuery,
        { group },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      const scenario: RolePlay | undefined = result.data?.vacationAssessment;
      if (!scenario?.profile || !scenario.brief) throw Error("Missing ID card");
      setAssignment({ group, scenario, activity: introductions(scenario) });
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  if (assignment)
    return (
      <Conversation
        vacation={assignment.activity}
        scenario={assignment.scenario}
        retry={() => void draw(assignment.group)}
        changeGroup={() => setAssignment(undefined)}
      />
    );
  return <RolePicker draw={draw} busy={busy} error={error} />;
}

function RolePicker({
  draw,
  busy,
  error,
}: {
  draw: (group: RoleGroup) => void;
  busy: boolean;
  error: boolean;
}) {
  const [audio] = useState(() => new Dialogue());
  useEffect(() => () => audio.close(), [audio]);
  return (
    <main className={s.scene} lang="en">
      <Sophie audio={audio} />
      <header className={s.header}>
        <Link className={s.location} href="/games/assessment">
          <ArrowLeft size={18} />
          Assessment
        </Link>
        <Sample audio={audio} />
      </header>
      <section className={s.dock}>
        <div className={s.intro}>
          <div>
            <div className={s.tag}>
              <IdCard size={16} /> A1 · Unit 1 · Speaking review
            </div>
            <h1>Nice to meet you!</h1>
            <p>
              Choose your gender for a random ID card. Use the details on the
              card when you meet Sophie.
            </p>
          </div>
          <div className={s.picker}>
            <span id="group-label">ID card gender</span>
            <div role="group" aria-labelledby="group-label">
              {(["female", "male", "any"] as const).map((group) => (
                <button
                  type="button"
                  key={group}
                  disabled={busy}
                  onClick={() => draw(group)}
                >
                  {group === "male"
                    ? "Male"
                    : group === "female"
                      ? "Female"
                      : "Any"}
                </button>
              ))}
            </div>
            <small role="status">
              {busy
                ? "Getting your ID card…"
                : "This choice is only for this activity."}
            </small>
          </div>
          {error && (
            <p className={s.problem} role="alert">
              Couldn’t draw an ID card. Please choose a group again.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}

function Sample({ audio }: { audio: Dialogue }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const epoch = useRef(0);
  useEffect(
    () => () => {
      epoch.current++;
      audio.stop();
    },
    [audio],
  );
  async function preview() {
    const run = ++epoch.current;
    audio.stop();
    setFailed(false);
    setPlaying(!playing);
    if (playing) return;
    try {
      await audio.play([clip("sample")]);
    } catch {
      if (run === epoch.current) setFailed(true);
    } finally {
      if (run === epoch.current) setPlaying(false);
    }
  }
  return (
    <button className={s.preview} onClick={preview}>
      {playing ? (
        <Square size={15} fill="currentColor" />
      ) : (
        <Volume2 size={19} />
      )}
      {playing ? "Stop preview" : failed ? "Retry audio" : "Hear Sophie"}
    </button>
  );
}

function Conversation({
  vacation,
  scenario,
  retry,
  changeGroup,
}: {
  vacation: Activity;
  scenario: RolePlay;
  retry: () => void;
  changeGroup: () => void;
}) {
  const { brief, profile } = scenario;
  const [objectives, setObjectives] = useState(true);
  const idDialog = useRef<HTMLDialogElement>(null);
  const idCard = <RoleId person={profile} level={brief.level} />;
  const { goals, lines } = vacation;

  const [audio] = useState(() => new Dialogue());
  const [phase, setPhase] = useState<Phase>("intro");
  const [captions, setCaptions] = useState(true);
  const [typed, setTyped] = useState(false);
  const [problem, setProblem] = useState("");
  const [attempt, setAttempt] = useState(begin);
  const [notice, setNotice] = useState("");
  const [heard, setHeard] = useState("");
  const speech = useRef<Speech | null>(null);
  const epoch = useRef(0);
  const held = useRef(false);
  const limit = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const dialog = useRef<HTMLDialogElement>(null);
  const textBox = useRef<HTMLInputElement>(null);
  const intro = phase === "intro",
    loading = phase === "loading",
    recording = phase === "recording";
  const playing = !intro && !loading && phase !== "review";
  const final = !pending(vacation, attempt);
  const count = goals.filter((g) =>
    ["sentence", "short"].includes(attempt.answers[g.id]),
  ).length;

  function release() {
    held.current = false;
    clearTimeout(limit.current);
    speech.current?.release();
  }
  function stop() {
    ++epoch.current;
    release();
    audio.stop();
    speech.current?.stop();
    speech.current = null;
  }
  useEffect(() => {
    const blur = () => {
      if (held.current) release();
    };
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("blur", blur);
      stop();
      audio.close();
    };
  }, [audio]);
  useEffect(() => {
    if (phase === "ready" && typed) textBox.current?.focus();
  }, [phase, typed]);

  function finish() {
    stop();
    dialog.current?.close();
    setPhase("review");
    idDialog.current?.close();
  }
  async function say(next: Attempt) {
    const run = ++epoch.current;
    setAttempt(next);
    setPhase("speaking");
    setNotice("");
    try {
      await audio.play(next.prompts.map(clip));
    } catch {
      if (run === epoch.current) {
        setCaptions(true);
        setNotice("Audio unavailable. Read the subtitles or replay.");
      }
    }
    if (run !== epoch.current) return;
    if (!pending(vacation, next)) finish();
    else setPhase("ready");
  }
  async function start(textMode = false) {
    stop();
    setObjectives(false);
    idDialog.current?.close();
    setProblem("");
    setTyped(textMode);
    setHeard("");
    const run = epoch.current;
    setPhase("loading");
    void audio.unlock().catch(() => {});
    if (!textMode) {
      const input = new Speech((message) => {
        if (epoch.current === run) setNotice(message);
      });
      speech.current = input;
      try {
        await input.prepare();
      } catch (e) {
        if (epoch.current !== run) return;
        stop();
        setPhase("intro");
        setProblem(
          e instanceof DOMException && e.name === "NotAllowedError"
            ? "Microphone access is blocked. Allow it in your browser, or practice by typing."
            : "Couldn’t start local speech. Check your microphone and connection, or practice by typing.",
        );
        return;
      }
    }
    if (epoch.current === run) void say(begin());
  }
  async function submit(raw: string) {
    const run = epoch.current;
    setPhase("thinking");
    const intent = raw ? await speech.current?.intent(raw) : undefined;
    if (run !== epoch.current) return;
    setHeard(raw);
    void say(advance(vacation, attempt, raw, intent));
  }
  async function press() {
    const input = speech.current;
    if (
      !input ||
      held.current ||
      final ||
      (phase !== "ready" && phase !== "speaking")
    )
      return;
    const run = ++epoch.current;
    audio.stop();
    held.current = true;
    setHeard("");
    setNotice("");
    setPhase("recording");
    try {
      const recording = await input.capture(() => run === epoch.current);
      if (!recording || run !== epoch.current) return;
      if (!held.current) {
        input.release();
        setNotice("Hold the mic while you speak.");
        setPhase("ready");
        return;
      }
      limit.current = setTimeout(release, 20000);
      const data = await recording.clip;
      if (run !== epoch.current) return;
      release();
      setPhase("thinking");
      const text = await input.transcript(data);
      if (run === epoch.current) void submit(text);
    } catch {
      if (run !== epoch.current) return;
      release();
      setNotice("I couldn’t hear that. Try again or type your reply.");
      setPhase("ready");
    }
  }
  function confirmEnd() {
    if (final) {
      finish();
      return;
    }
    ++epoch.current;
    audio.stop();
    release();
    setPhase("ready");
    dialog.current?.showModal();
  }
  function reset() {
    stop();
    setNotice("");
    setProblem("");
    setAttempt(begin());
    setPhase("intro");
    setHeard("");
  }

  return (
    <>
      {objectives && (
        <Briefing
          brief={brief}
          identity={idCard}
          onClose={() => setObjectives(false)}
          onBegin={() => void start()}
          actionNote="Uses your microphone · Up to 500 MB on first use"
        />
      )}
      <main className={s.scene} lang="en">
        <Sophie audio={audio} />
        {phase === "review" ? (
          <div className={s.shade}>
            <Feedback
              goals={goals}
              attempt={attempt}
              reset={retry}
              brief={brief}
            />
          </div>
        ) : (
          <>
            <header className={s.header}>
              {playing ? (
                <div className={s.location}>
                  <MapPin size={18} /> Positano, Italy
                </div>
              ) : (
                <Link className={s.location} href="/games/assessment">
                  <ArrowLeft size={18} /> Assessment
                </Link>
              )}
              {playing && (
                <div
                  className={s.progress}
                  aria-label={count + " of " + goals.length + " topics covered"}
                >
                  {goals.map((g, i) => (
                    <i key={g.id} data-done={i < count} />
                  ))}{" "}
                  <span>
                    {count} / {goals.length}
                  </span>
                </div>
              )}
              {!playing ? (
                !loading && !objectives && <Sample audio={audio} />
              ) : (
                <button className={s.end} onClick={confirmEnd}>
                  <Flag size={16} />
                  End<span> session</span>
                </button>
              )}
            </header>
            {!objectives && (
              <>
                <button
                  type="button"
                  className={s.reveal}
                  aria-haspopup="dialog"
                  onClick={() => idDialog.current?.showModal()}
                >
                  <IdCard size={18} />
                  ID card
                </button>
                <aside
                  className={s.cardWrap}
                  aria-label="Your fictional ID card"
                >
                  {idCard}
                </aside>
                <dialog
                  className={s.idDialog}
                  ref={idDialog}
                  aria-label="Your ID card"
                  onClick={(e) => {
                    if (e.target === e.currentTarget) idDialog.current?.close();
                  }}
                >
                  <button
                    type="button"
                    aria-label="Close ID card"
                    className={s.closeCard}
                    onClick={() => idDialog.current?.close()}
                  >
                    <X size={21} />
                  </button>
                  {idCard}
                </dialog>
              </>
            )}
            <section className={s.dock} data-playing={playing}>
              {!playing ? (
                <div className={s.intro}>
                  <div>
                    <div className={s.tag}>
                      <Luggage size={15} /> {brief.level} · Unit {brief.unit} ·{" "}
                      {brief.skill} review
                    </div>
                    <h1>{brief.title}</h1>
                    <p>{brief.situation}</p>
                  </div>
                  <div className={s.action}>
                    {loading ? (
                      <>
                        <span role="status">{notice}</span>
                        <button className={s.link} onClick={reset}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          className={s.primary}
                          onClick={() => setObjectives(true)}
                        >
                          <Mic size={20} />
                          View objectives
                          <ArrowRight size={18} />
                        </button>
                        <button className={s.link} onClick={changeGroup}>
                          Change ID group
                        </button>
                      </>
                    )}
                  </div>
                  {problem && (
                    <p className={s.problem} role="alert">
                      {problem}{" "}
                      <button className={s.link} onClick={() => start(true)}>
                        Type instead
                      </button>
                    </p>
                  )}
                </div>
              ) : (
                <>
                  <div className={s.speaker}>
                    <AudioLines size={18} />
                    Sophie
                  </div>
                  <div className={s.dialogue} aria-live="polite">
                    {captions ? (
                      <p>
                        {attempt.prompts.map((key) => lines[key]).join(" ")}
                      </p>
                    ) : (
                      <span>
                        {phase === "speaking"
                          ? "Sophie is speaking…"
                          : "Subtitles off"}
                      </span>
                    )}
                    {notice ? (
                      <small>
                        {notice}{" "}
                        {notice.includes("type") && (
                          <button
                            className={s.link}
                            onClick={() => setTyped(true)}
                          >
                            Type instead
                          </button>
                        )}
                      </small>
                    ) : captions && heard ? (
                      <small>You · {heard}</small>
                    ) : null}
                  </div>
                  {!final && (
                    <div className={s.controls}>
                      <button
                        disabled={recording || phase === "thinking"}
                        onClick={() => say(attempt)}
                        aria-label="Replay"
                      >
                        <RotateCcw size={21} />
                        <span>Replay</span>
                      </button>
                      {typed ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const input = textBox.current;
                            if (input?.value.trim()) {
                              void submit(input.value.trim());
                              input.value = "";
                            }
                          }}
                        >
                          <input
                            ref={textBox}
                            maxLength={250}
                            placeholder="Type your reply"
                            aria-label="Your reply"
                            disabled={phase === "thinking"}
                          />
                          <button
                            aria-label="Send"
                            disabled={phase === "thinking"}
                          >
                            <Send size={19} />
                          </button>
                        </form>
                      ) : (
                        <button
                          className={s.primary}
                          data-live={recording}
                          disabled={phase === "thinking"}
                          aria-label="Hold to speak"
                          onContextMenu={(e) => e.preventDefault()}
                          onPointerDown={(e) => {
                            if (e.button !== 0 || !e.isPrimary) return;
                            e.currentTarget.setPointerCapture(e.pointerId);
                            void press();
                          }}
                          onPointerUp={release}
                          onPointerCancel={release}
                          onLostPointerCapture={release}
                          onKeyDown={(e) => {
                            if ([" ", "Enter"].includes(e.key)) {
                              e.preventDefault();
                              if (!e.repeat) void press();
                            }
                          }}
                          onKeyUp={(e) => {
                            if ([" ", "Enter"].includes(e.key)) {
                              e.preventDefault();
                              release();
                            }
                          }}
                          onBlur={release}
                        >
                          {recording ? (
                            <CircleStop size={21} />
                          ) : (
                            <Mic size={20} />
                          )}
                          {recording
                            ? "Release to send"
                            : phase === "thinking"
                              ? "Listening…"
                              : "Hold to speak"}
                        </button>
                      )}
                      <button
                        aria-label="Subtitles"
                        aria-pressed={captions}
                        onClick={() => setCaptions(!captions)}
                      >
                        <Captions size={23} />
                        <span>Subtitles</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
            <dialog ref={dialog} className={s.confirm}>
              <h2>Finish this conversation?</h2>
              <p>Review the details you’ve shared so far.</p>
              <div>
                <button
                  className={s.link}
                  onClick={() => dialog.current?.close()}
                >
                  Keep going
                </button>
                <button className={s.primary} onClick={finish}>
                  See feedback
                </button>
              </div>
            </dialog>
          </>
        )}
      </main>
    </>
  );
}
