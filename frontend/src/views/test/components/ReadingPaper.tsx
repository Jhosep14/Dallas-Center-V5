"use client";

import { useEffect, useRef } from "react";
import type { PublicQuestion, ReadingPage } from "@/views/test/types";
import styles from "./reading-paper.module.css";

type Props = {
  page: ReadingPage;
  questions: PublicQuestion[];
  answers: Record<string, string>;
  currentQuestionId: string;
  onAnswer: (id: string, value: string) => void;
  onSelect: (id: string) => void;
};

export function ReadingPaper({
  page,
  questions,
  answers,
  currentQuestionId,
  onAnswer,
  onSelect,
}: Props) {
  const paperRef = useRef<HTMLElement>(null);
  const pageQuestions = questions.filter(
    (question) => question.reading?.pageId === page.id,
  );
  const firstNumber = pageQuestions[0]?.reading?.number ?? 1;
  const lastNumber = pageQuestions.at(-1)?.reading?.number ?? firstNumber;

  useEffect(() => {
    const field = paperRef.current?.querySelector<HTMLInputElement>(
      `[id="answer-${currentQuestionId}"]`,
    );
    if (field && document.activeElement !== field) {
      field.focus({ preventScroll: true });
      field.scrollIntoView({ block: "nearest" });
    }
  }, [currentQuestionId]);

  function answerField(question: PublicQuestion) {
    const layout = question.reading!;
    return (
      <span className={styles.gap}>
        {page.part === 3 && (
          <strong aria-hidden="true">({layout.number}) </strong>
        )}
        <input
          id={`answer-${question.id}`}
          className={`${styles.answer} ${page.part === 4 ? styles.phraseAnswer : ""}`}
          type="text"
          aria-label={`Set ${page.set}, question ${layout.number}, ${layout.keyword}`}
          aria-describedby="paper-instructions"
          value={answers[question.id] ?? ""}
          maxLength={question.maxLength ?? 100}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          onFocus={() => onSelect(question.id)}
          onChange={(event) =>
            onAnswer(question.id, event.target.value.toUpperCase())
          }
        />
      </span>
    );
  }

  function sentence(question: PublicQuestion, text: string) {
    const [before, after = ""] = text.split("{{gap}}");
    return (
      <>
        {before}
        {answerField(question)}
        {after}
      </>
    );
  }

  return (
    <article
      ref={paperRef}
      className={styles.paper}
      aria-label={`Set ${page.set}, Part ${page.part}: ${page.title}`}
    >
      <div id="paper-instructions" className={styles.instructions}>
        {page.part === 3 ? (
          <>
            <p>
              For questions{" "}
              <strong>
                {firstNumber}–{lastNumber}
              </strong>
              , read the text below. Use the word given in capitals at the end
              of some of the lines to form a word that fits in the gap{" "}
              <strong>in the same line</strong>. There is an example at the
              beginning <strong>(0)</strong>.
            </p>
            <p>
              Write your answers{" "}
              <strong>IN CAPITAL LETTERS in the gaps below.</strong>
            </p>
            <p className={styles.example}>
              <strong>Example:</strong>{" "}
              <span className={styles.exampleNumber}>0</span>
              <span
                className={styles.letterBoxes}
                aria-label={page.exampleAnswer}
              >
                {page.exampleAnswer
                  .padEnd(19, " ")
                  .split("")
                  .map((letter, index) => (
                    <span key={index} aria-hidden="true">
                      {letter === " " ? "\u00a0" : letter}
                    </span>
                  ))}
              </span>
            </p>
          </>
        ) : (
          <>
            <p>
              For questions{" "}
              <strong>
                {firstNumber}–{lastNumber}
              </strong>
              , complete the second sentence so that it has a similar meaning to
              the first sentence, using the word given.{" "}
              <strong>Do not change the word given.</strong> You must use
              between <strong>two and five words</strong>, including the word
              given. Here is an example <strong>(0)</strong>.
            </p>
            <p>
              <strong>Example:</strong>
            </p>
            <div className={styles.transformationExample}>
              <strong>0</strong>
              <div>
                <p>I’ll be very happy when I go on holiday.</p>
                <p className={styles.keyword}>FORWARD</p>
                <p>
                  I’m <span className={styles.exampleDots}>………………………………</span>{" "}
                  on holiday.
                </p>
              </div>
            </div>
            <p>
              The gap can be filled by the words ‘looking forward to going’ so
              you write:
            </p>
            <p className={styles.example}>
              <strong>Example:</strong>{" "}
              <span className={styles.exampleNumber}>0</span>
              <span className={styles.examplePhrase}>{page.exampleAnswer}</span>
            </p>
            <p>
              Write only the missing words{" "}
              <strong>IN CAPITAL LETTERS in the gaps below.</strong>
            </p>
          </>
        )}
      </div>

      <h2
        id="question-prompt"
        className={page.part === 3 ? styles.passageTitle : styles.srOnly}
      >
        {page.title}
      </h2>

      {page.part === 3 ? (
        <div className={styles.passage}>
          {page.paragraphs?.map((paragraph, paragraphIndex) => (
            <div key={paragraphIndex} className={styles.paragraph}>
              {paragraph.map((row, rowIndex) => {
                const question =
                  "questionId" in row
                    ? pageQuestions.find((q) => q.id === row.questionId)
                    : undefined;
                const keyword =
                  question?.reading?.keyword ??
                  ("keyword" in row ? row.keyword : "");
                return (
                  <div
                    key={rowIndex}
                    className={`${styles.formationRow} ${keyword ? "" : styles.fullRow}`}
                  >
                    <div>
                      {question
                        ? sentence(question, question.prompt)
                        : "text" in row
                          ? row.text
                          : ""}
                    </div>
                    {keyword && (
                      <strong className={styles.baseWord}>{keyword}</strong>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      ) : (
        <ol start={firstNumber} className={styles.transformations}>
          {pageQuestions.map((question) => (
            <li key={question.id} value={question.reading!.number}>
              <p>{question.prompt}</p>
              <p className={styles.keyword}>{question.reading!.keyword}</p>
              <p>
                {sentence(question, question.reading!.sentence ?? "{{gap}}")}
              </p>
            </li>
          ))}
        </ol>
      )}
    </article>
  );
}
