import type { MeetingSummary, MeetingTask } from "./schema";

/** Таблица задач. Её импортируют Jira, Notion, Asana и другие трекеры, а ещё Excel. */
export function toCsv(tasks: MeetingTask[]) {
  const rows = [
    ["Задача", "Ответственный", "Срок", "Фраза со встречи"],
    ...tasks.map((task) => [task.title, task.assignee ?? "", task.deadline ?? "", task.quote]),
  ];
  // Невидимый знак в начале нужен Excel, чтобы он правильно прочитал кириллицу.
  return "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
}

function csvCell(text: string) {
  // Ячейку, похожую на формулу, Excel выполнил бы. Апостроф превращает её в обычный текст.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Документ для заметок и вики: задачи превращаются в список с галочками. */
export function toMarkdown(
  { summary, tasks }: MeetingSummary,
  isDone: (index: number) => boolean = () => false,
) {
  const lines = tasks.map((task, i) => {
    const details = [task.assignee, task.deadline && `срок: ${task.deadline}`].filter(Boolean);
    const suffix = details.length > 0 ? ` (${details.join(", ")})` : "";
    return `- [${isDone(i) ? "x" : " "}] ${task.title}${suffix}`;
  });

  return [
    "# Итоги встречи",
    "",
    summary,
    "",
    "## Задачи",
    "",
    ...(lines.length > 0 ? lines : ["На встрече не обсуждали задачи."]),
    "",
  ].join("\n");
}

export function download(name: string, content: string, type: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
}
