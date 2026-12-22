import { describe, expect, it } from "vitest";
import { readPartial } from "@/lib/partial";

const FULL = {
  summary: 'Решили назвать проект "Море" {пока так}.\nЗапуск в пятницу.',
  tasks: [
    { title: "Подготовить макет", assignee: "Аня", deadline: null, quote: "Аня подготовит макет" },
    { title: "Проверить форму", assignee: "Борис", deadline: "завтра", quote: "Борис проверит {всё}" },
  ],
};

describe("readPartial", () => {
  it("читает ответ, оборванный в любом месте, и не показывает недописанные задачи", () => {
    const json = JSON.stringify(FULL);
    let seen = { summary: "", tasks: 0 };

    for (let end = 1; end <= json.length; end++) {
      const partial = readPartial(json.slice(0, end));
      if (!partial) continue;

      expect(FULL.summary.startsWith(partial.summary)).toBe(true);
      expect(partial.tasks).toEqual(FULL.tasks.slice(0, partial.tasks.length));
      // Текст только прибывает: ничего из показанного не пропадает.
      expect(partial.summary.length).toBeGreaterThanOrEqual(seen.summary.length);
      expect(partial.tasks.length).toBeGreaterThanOrEqual(seen.tasks);
      seen = { summary: partial.summary, tasks: partial.tasks.length };
    }

    expect(readPartial(json)).toEqual(FULL);
  });

  it("показывает готовую задачу, даже если следующая уже началась", () => {
    const json = JSON.stringify(FULL);
    const cut = json.slice(0, json.indexOf("Проверить"));

    expect(readPartial(cut)?.tasks).toEqual([FULL.tasks[0]]);
  });

  it("возвращает null, пока показывать нечего", () => {
    for (const json of ["", "{", '{"summ', '{"summary":', '{"summary":"', "привет"]) {
      expect(readPartial(json), json).toBeNull();
    }
  });
});
