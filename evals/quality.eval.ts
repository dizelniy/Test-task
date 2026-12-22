import { existsSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { summarizeMeeting } from "@/lib/summarize";
import { CASES } from "./cases";
import { grade, type Grade } from "./grade";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

/**
 * Измеряет качество ответов на настоящей модели: `npm run eval`.
 * Запускайте после каждой правки промпта и сравнивайте итог с прошлым.
 * Каждая встреча — один запрос, а бесплатной модели можно отправить 50 в день.
 */
const grades: Grade[] = [];

describe.concurrent("качество разбора", () => {
  it.each(CASES)("$name", async (meeting) => {
    const result = grade(meeting, await summarizeMeeting(meeting.transcript));
    grades.push(result);
    expect(result.mistakes).toEqual([]);
  });
});

afterAll(() => {
  const total = (name: "tasks" | "assignees" | "deadlines" | "quotes") => {
    const right = grades.reduce((sum, item) => sum + item[name].right, 0);
    const all = grades.reduce((sum, item) => sum + item[name].total, 0);
    return `${right} из ${all}`;
  };

  console.log(
    [
      `Встреч разобрано: ${grades.length} из ${CASES.length}`,
      `Без единой ошибки: ${grades.filter((item) => item.mistakes.length === 0).length}`,
      `Найдено задач: ${total("tasks")}`,
      `Лишних задач: ${grades.reduce((sum, item) => sum + item.extra, 0)}`,
      `Верный ответственный: ${total("assignees")}`,
      `Верный срок: ${total("deadlines")}`,
      `Цитаты дословно: ${total("quotes")}`,
    ].join("\n"),
  );
});
