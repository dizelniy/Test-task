import { describe, expect, it } from "vitest";
import { CASES } from "@/evals/cases";
import { grade } from "@/evals/grade";

const [meeting] = CASES; // пример из ТЗ
const GOOD = {
  summary: "Первую версию выпускают в пятницу.",
  tasks: [
    { title: "Подготовить макет", assignee: "Аня", deadline: null, quote: "Аня подготовит макет" },
    { title: "Проверить форму", assignee: "Борис", deadline: null, quote: "Борис проверит форму" },
  ],
};

describe("оценка ответа модели", () => {
  it("верный ответ не вызывает замечаний", () => {
    expect(grade(meeting, GOOD).mistakes).toEqual([]);
  });

  it("замечает дату релиза вместо срока задачи", () => {
    const [first, second] = GOOD.tasks;
    const result = grade(meeting, { ...GOOD, tasks: [{ ...first, deadline: "пятница" }, second] });

    expect(result.deadlines).toEqual({ right: 1, total: 2 });
    expect(result.mistakes).toHaveLength(1);
  });

  it("замечает пропущенную, лишнюю и выдуманную задачу", () => {
    const invented = { title: "Купить торт", assignee: null, deadline: null, quote: "купим торт" };
    const result = grade(meeting, { ...GOOD, tasks: [GOOD.tasks[0], invented] });

    expect(result.tasks).toEqual({ right: 1, total: 2 });
    expect(result.extra).toBe(1);
    expect(result.quotes).toEqual({ right: 1, total: 2 });
  });

  it("замечает метку голоса в резюме и в названии задачи", () => {
    const [first, second] = GOOD.tasks;
    const summary = "Выпуск в пятницу. Спикер 3 доделает макет.";
    const tasks = [first, { ...second, title: "Проверить форму Спикера 2" }];

    expect(grade(meeting, { ...GOOD, summary }).mistakes).toHaveLength(1);
    expect(grade(meeting, { ...GOOD, tasks }).mistakes).toHaveLength(1);
  });
});
