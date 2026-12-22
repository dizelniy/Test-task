import { findQuote } from "@/lib/quotes";
import type { MeetingSummary } from "@/lib/schema";
import type { Case, ExpectedTask } from "./cases";

type Score = { right: number; total: number };

export type Grade = {
  /** Сколько ожидаемых задач нашла модель. */
  tasks: Score;
  /** Сколько задач она придумала. */
  extra: number;
  assignees: Score;
  deadlines: Score;
  /** Сколько цитат действительно есть в тексте. */
  quotes: Score;
  /** Все расхождения простыми словами. */
  mistakes: string[];
};

/** Сравнивает ответ модели с фактами, которые есть во встрече. */
export function grade(expected: Case, answer: MeetingSummary): Grade {
  const mistakes: string[] = [];
  const left = [...answer.tasks];
  const assignees = { right: 0, total: 0 };
  const deadlines = { right: 0, total: 0 };
  let found = 0;

  for (const task of expected.tasks) {
    const index = left.findIndex(({ title }) => task.about.test(title));
    if (index === -1) {
      mistakes.push(`не нашла задачу ${task.about}`);
      continue;
    }
    const [actual] = left.splice(index, 1);
    found++;
    compare(assignees, "ответственный", task.assignee, actual.assignee);
    compare(deadlines, "срок", task.deadline, actual.deadline);

    function compare(score: Score, name: string, fact: ExpectedTask["deadline"], value: string | null) {
      score.total++;
      if (fact === null ? value === null : value !== null && fact.test(value)) score.right++;
      else mistakes.push(`«${actual.title}»: ${name} «${value}», а должен быть ${fact ?? "null"}`);
    }
  }

  for (const { title } of left) mistakes.push(`лишняя задача «${title}»`);

  const lost = answer.tasks.filter(({ quote }) => !findQuote(expected.transcript, quote));
  for (const { quote } of lost) mistakes.push(`цитаты нет в тексте: «${quote}»`);

  if (expected.summary && !expected.summary.test(answer.summary)) {
    mistakes.push(`в резюме нет ${expected.summary}: «${answer.summary}»`);
  }

  // Метки голосов допустимы только в поле «ответственный».
  for (const text of [answer.summary, ...answer.tasks.map(({ title }) => title)]) {
    if (/Спикер\S* \d/.test(text)) mistakes.push(`метка голоса в тексте: «${text}»`);
  }

  return {
    tasks: { right: found, total: expected.tasks.length },
    extra: left.length,
    assignees,
    deadlines,
    quotes: { right: answer.tasks.length - lost.length, total: answer.tasks.length },
    mistakes,
  };
}
