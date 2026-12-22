import { describe, expect, it } from "vitest";
import { meetingSummarySchema } from "@/lib/schema";

/** Что останется от ответственного и срока после проверки ответа модели. */
function read(assignee: string | null, deadline: string | null) {
  const task = { title: "Прочитать договор", assignee, deadline, quote: "Почитаю" };
  const { tasks } = meetingSummarySchema.parse({ summary: "Итог", tasks: [task], speakers: [] });
  return [tasks[0].assignee, tasks[0].deadline];
}

describe("meetingSummarySchema", () => {
  it.each(["Не назвали", "не указан", "Срок не определён", "неизвестно", "null", "нет", "—", " "])(
    "отговорку «%s» считает пустым полем",
    (text) => expect(read(text, text)).toEqual([null, null]),
  );

  it.each(["Ты", "я", "Она", "кто-нибудь"])("местоимение «%s» не считает именем", (text) =>
    expect(read(text, null)).toEqual([null, null]),
  );

  it.each([
    ["Яна", "завтра"],
    ["Спикер 2", "не позже пятницы"],
    ["Нетребко", "до Нового года"],
    [null, null],
  ])("настоящие значения не трогает: %s, %s", (assignee, deadline) =>
    expect(read(assignee, deadline)).toEqual([assignee, deadline]),
  );
});
