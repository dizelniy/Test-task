import { countWords } from "./format";
import type { MeetingSummary, MeetingTask } from "./schema";

export type TaskGroup = { assignee: string | null; tasks: number[] };

/** Задачи по людям. Внутри группы лежат номера задач, чтобы не терять связь с цитатами. */
export function groupByAssignee(tasks: MeetingTask[]): TaskGroup[] {
  const groups = new Map<string | null, number[]>();
  tasks.forEach(({ assignee }, i) => groups.set(assignee, [...(groups.get(assignee) ?? []), i]));

  return [...groups]
    .map(([assignee, indexes]) => ({ assignee, tasks: indexes }))
    .sort((a, b) => Number(a.assignee === null) - Number(b.assignee === null));
}

/** Сколько процентов слов из расшифровки не понадобились в итогах. */
export function waterShare(transcript: string, { summary, tasks }: MeetingSummary) {
  const before = countWords(transcript);
  const after = countWords(
    [summary, ...tasks.flatMap((task) => [task.title, task.assignee, task.deadline])].join(" "),
  );
  // Что-то всегда остаётся, поэтому даже после очень длинной встречи не пишем «100%».
  const percent = before > after ? Math.min(99, Math.round((1 - after / before) * 100)) : 0;
  return { before, after, percent };
}
