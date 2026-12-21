import type { PublicQuestion } from "@/views/test/types";
import styles from "./writing-paper.module.css";

export function WritingPaper({ question }: { question: PublicQuestion }) {
  return (
    <article className={styles.paper} aria-label="Writing question">
      <div className={styles.instructions}>
        {question.instruction?.split("\n\n").map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
      <section className={styles.notes}>
        <h2 id="question-prompt">{question.prompt}</h2>
        <div>
          <h3>Notes</h3>
          <p>Write about:</p>
        </div>
        <ol>
          {question.writingNotes?.map((note, index) => (
            <li key={index}>{note}</li>
          ))}
        </ol>
      </section>
    </article>
  );
}
