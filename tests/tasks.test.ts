import { describe, expect, it } from "vitest";
import { groupByAssignee, waterShare } from "@/lib/tasks";

const task = (title: string, assignee: string | null) => ({ title, assignee, deadline: null, quote: "" });

describe("groupByAssignee", () => {
  it("собирает задачи по людям и ставит задачи без ответственного в конец", () => {
    const groups = groupByAssignee([task("a", null), task("b", "Аня"), task("c", "Борис"), task("d", "Аня")]);

    expect(groups).toEqual([
      { assignee: "Аня", tasks: [1, 3] },
      { assignee: "Борис", tasks: [2] },
      { assignee: null, tasks: [0] },
    ]);
  });
});

describe("waterShare", () => {
  it("считает, какая доля слов оказалась лишней", () => {
    const words = Array(100).fill("слово").join(" ");
    expect(waterShare(words, { summary: "Итог из четырёх слов", tasks: [] })).toEqual({
      before: 100,
      after: 4,
      percent: 96,
    });
  });

  it("не доходит до 100%, ведь итоги остались", () => {
    expect(waterShare("слово ".repeat(5000), { summary: "Итог", tasks: [] }).percent).toBe(99);
  });

  it("не бывает отрицательной, если встреча и так короткая", () => {
    expect(waterShare("Аня", { summary: "Аня сделает макет", tasks: [] }).percent).toBe(0);
  });
});
