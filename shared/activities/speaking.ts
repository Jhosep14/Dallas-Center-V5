/** A pure review model. A design preview can run the exact same rubric in memory. */
export type Goal = {
  id: string;
  label: string;
  value: string;
  example: string;
  match: (text: string, prompted: boolean) => "sentence" | "short" | undefined;
};

export type Activity = {
  goals: Goal[];
  lines: Record<string, string>;
  normalize: (raw: string) => string;
  response: (text: string, current: string, intent?: string) => string[];
};

export type Attempt = {
  answers: Record<string, "sentence" | "short" | "unconfirmed">;
  retry: boolean;
  prompts: string[];
};

export function begin(): Attempt {
  return { answers: {}, retry: false, prompts: ["hello"] };
}

export function pending(activity: Activity, attempt: Attempt) {
  return activity.goals.find((g) => !attempt.answers[g.id]);
}

export function advance(
  activity: Activity,
  attempt: Attempt,
  raw: string,
  intent?: string,
): Attempt {
  const goal = pending(activity, attempt);
  if (!goal) return attempt;
  const text = activity.normalize(raw);
  const reply = activity.response(text, goal.id, intent);
  const answers = { ...attempt.answers };
  let recognized = false;

  for (const g of activity.goals) {
    if (answers[g.id] && answers[g.id] !== "unconfirmed") continue;
    const result = g.match(text, g === goal);
    if (result) {
      answers[g.id] = result;
      recognized = true;
    }
  }
  // Questions, silence and voluntary extra details don't spend an attempt.
  if (!recognized && !reply.length && text) {
    if (attempt.retry) answers[goal.id] = "unconfirmed";
    else return { answers, retry: true, prompts: [goal.id + "Again"] };
  }
  const next = pending(activity, { ...attempt, answers });
  const question = next ? next.id : "bye";
  if (!text) return { ...attempt, prompts: ["repeat", goal.id + "Again"] };
  return {
    answers,
    retry: next === goal && attempt.retry,
    prompts: [...reply, question],
  };
}
