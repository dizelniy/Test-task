import { describe, expect, it } from "vitest";
import { countWords, personToText, summaryToText, withNoun } from "@/lib/format";

describe("summaryToText", () => {
  it("добавляет ответственного и срок, только если они есть", () => {
    const text = summaryToText({
      summary: "Обсудили запуск.",
      tasks: [
        { title: "Подготовить макет", assignee: "Аня", deadline: null, quote: "" },
        { title: "Продлить домен", assignee: null, deadline: "до 1 марта", quote: "" },
        { title: "Проверить форму", assignee: "Борис", deadline: "в среду", quote: "" },
        { title: "Обновить прайс", assignee: null, deadline: null, quote: "" },
      ],
    });

    expect(text).toBe(
      [
        "Резюме встречи",
        "Обсудили запуск.",
        "",
        "Задачи",
        "1. Подготовить макет. Отвечает: Аня",
        "2. Продлить домен. Срок: до 1 марта",
        "3. Проверить форму. Отвечает: Борис. Срок: в среду",
        "4. Обновить прайс",
      ].join("\n"),
    );
  });

  it("прямо пишет, что задач не было", () => {
    expect(summaryToText({ summary: "Обсудили погоду.", tasks: [] })).toContain(
      "На встрече не обсуждали задачи.",
    );
  });
});

describe("personToText", () => {
  it("готовит сообщение для одного человека", () => {
    const text = personToText("Аня", [
      { title: "Подготовить макет", assignee: "Аня", deadline: "в среду", quote: "" },
      { title: "Написать клиенту", assignee: "Аня", deadline: null, quote: "" },
    ]);
    expect(text).toBe("Аня, задачи со встречи:\n1. Подготовить макет. Срок: в среду\n2. Написать клиенту");
  });
});

describe("счётчики", () => {
  it("считает слова, не принимая тире за слово", () => {
    expect(countWords("  Аня —  подготовит\nмакет. ")).toBe(3);
    expect(countWords("   ")).toBe(0);
  });

  it("склоняет существительное после числа", () => {
    const forms = ["слово", "слова", "слов"] as const;
    expect(withNoun(1, forms)).toBe("1 слово");
    expect(withNoun(3, forms)).toBe("3 слова");
    expect(withNoun(11, forms)).toBe("11 слов");
    expect(withNoun(21, forms)).toBe("21 слово");
  });
});
