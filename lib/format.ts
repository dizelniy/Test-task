import type { MeetingSummary, MeetingTask } from "./schema";

const pluralRules = new Intl.PluralRules("ru");

/** «1 слово», «3 слова», «11 слов». */
export function withNoun(count: number, [one, few, many]: readonly [string, string, string]) {
  const form = { one, few }[pluralRules.select(count) as "one" | "few"] ?? many;
  return `${count.toLocaleString("ru")} ${form}`;
}

export function countWords(text: string) {
  return text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** «04:05», а после часа «1:04:05». */
export function formatDuration(seconds: number) {
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, "0"));
  const hours = Math.floor(seconds / 3600);
  return [...(hours > 0 ? [hours] : []), ...parts].join(":");
}

export function formatFileSize(bytes: number) {
  const megabytes = bytes / 1024 / 1024;
  if (megabytes < 0.1) return `${Math.ceil(bytes / 1024)} КБ`;
  return `${megabytes.toLocaleString("ru", { maximumFractionDigits: 1 })} МБ`;
}

/** Текст для кнопки «Скопировать всё»: его можно сразу отправить в чат команды. */
export function summaryToText({ summary, tasks }: MeetingSummary) {
  const lines = tasks.map((task, i) =>
    taskLine(i, [
      task.title,
      task.assignee && `Отвечает: ${task.assignee}`,
      task.deadline && `Срок: ${task.deadline}`,
    ]),
  );

  return [
    "Резюме встречи",
    summary,
    "",
    "Задачи",
    ...(lines.length > 0 ? lines : ["На встрече не обсуждали задачи."]),
  ].join("\n");
}

/** Задачи одного человека, чтобы отправить их ему лично. */
export function personToText(name: string, tasks: MeetingTask[]) {
  const lines = tasks.map((task, i) =>
    taskLine(i, [task.title, task.deadline && `Срок: ${task.deadline}`]),
  );
  return [`${name}, задачи со встречи:`, ...lines].join("\n");
}

function taskLine(index: number, parts: (string | null)[]) {
  return `${index + 1}. ${parts.filter(Boolean).join(". ")}`;
}
