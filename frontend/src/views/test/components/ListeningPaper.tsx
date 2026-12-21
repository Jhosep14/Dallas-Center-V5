"use client";

import { useEffect, useRef } from "react";
import type { PublicQuestion } from "@/views/test/types";
import styles from "./listening-paper.module.css";

export function ListeningPaper({
  questions,
  currentQuestion,
  answers,
  onAnswer,
  onSelect,
}: {
  questions: PublicQuestion[];
  currentQuestion: PublicQuestion;
  answers: Record<string, string>;
  onAnswer: (id: string, value: string) => void;
  onSelect: (id: string) => void;
}) {
  const fieldsRef = useRef<Record<string, HTMLSelectElement | null>>({});
  const group = questions.filter(
    (question) =>
      question.listening?.groupId === currentQuestion.listening?.groupId,
  );
  const choices = group[0]?.options ?? [];
  useEffect(() => {
    const field = fieldsRef.current[currentQuestion.id];
    if (field && !field.matches(":focus")) {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "nearest" });
    }
  }, [currentQuestion.id]);

  return (
    <article
      className={styles.paper}
      aria-label="Listening Part 3 multiple matching"
    >
      <header className={styles.heading}>
        <h2 id="question-prompt">
          <span>Listening</span> Part {currentQuestion.part} Multiple matching
        </h2>
      </header>
      <div id="listening-instructions" className={styles.instructions}>
        {currentQuestion.instruction?.split("\n").map((line, index) => (
          <p key={index}>{line}</p>
        ))}
      </div>
      <div className={styles.matching}>
        <ol
          className={styles.choices}
          aria-label="Choices A to H"
          id="listening-choices"
        >
          {choices.map((choice) => (
            <li key={choice.id}>
              <strong>{choice.id}</strong>
              <span>{choice.label}</span>
            </li>
          ))}
        </ol>
        <div className={styles.speakers}>
          {group.map((question) => (
            <label className={styles.speaker} key={question.id}>
              <span>{question.prompt}</span>
              <span className={styles.answerBox}>
                <select
                  ref={(field) => {
                    fieldsRef.current[question.id] = field;
                  }}
                  id={`answer-${question.id}`}
                  aria-label={`${question.prompt} answer`}
                  aria-describedby="listening-instructions listening-choices"
                  value={answers[question.id] ?? ""}
                  onFocus={() => onSelect(question.id)}
                  onChange={(event) =>
                    onAnswer(question.id, event.target.value)
                  }
                >
                  <option value="">—</option>
                  {choices.map((choice) => (
                    <option
                      key={choice.id}
                      value={choice.id}
                      disabled={group.some(
                        (other) =>
                          other.id !== question.id &&
                          answers[other.id] === choice.id,
                      )}
                    >
                      {choice.id}
                    </option>
                  ))}
                </select>
                <span className={styles.number} aria-hidden="true">
                  {question.listening?.number}
                </span>
              </span>
            </label>
          ))}
        </div>
      </div>
    </article>
  );
}
