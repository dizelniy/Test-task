import { describe, expect, it } from "vitest";
import { findSpeakers, nameSpeakers, renameSpeaker, toDialogue } from "@/lib/speakers";

type Words = Parameters<typeof toDialogue>[0];

/** Короткая запись ответа сервиса: «S1 Привет» — слово, «S1 ,» — знак препинания. */
function words(...items: string[]): Words {
  return items.map((item) => {
    const [speaker, content] = item.split(" ");
    const isWord = /[\p{L}\d]/u.test(content);
    return {
      type: isWord ? "word" : "punctuation",
      ...(isWord ? {} : { attaches_to: "previous" }),
      start_time: 0,
      end_time: 0,
      alternatives: [{ content, speaker, confidence: 1, language: "ru" }],
    } as Words[number];
  });
}

describe("toDialogue", () => {
  it("собирает слова в подписанные реплики", () => {
    const result = toDialogue(
      words("S1 Борис", "S1 ,", "S1 проверишь", "S1 форму", "S1 ?", "S2 Да", "S2 ."),
    );
    expect(result).toBe("Спикер 1: Борис, проверишь форму?\nСпикер 2: Да.");
  });

  it("слово без голоса оставляет тому, кто говорил", () => {
    expect(toDialogue(words("S1 Начнём", "UU сегодня", "S2 Хорошо"))).toBe(
      "Спикер 1: Начнём сегодня\nСпикер 2: Хорошо",
    );
  });

  it("не подписывает запись с одним голосом", () => {
    expect(toDialogue(words("S1 Купить", "S1 хлеб", "S1 ."))).toBe("Купить хлеб.");
  });

  it("тишина превращается в пустой текст", () => {
    expect(toDialogue([])).toBe("");
  });
});

describe("findSpeakers", () => {
  it("находит и метки, и имена, а случайное двоеточие пропускает", () => {
    const text = "Итог: всё хорошо\nАня: Привет\nСпикер 2: Привет\nАня: Начнём";
    expect(findSpeakers(text)).toEqual([
      { name: "Аня", isUnknown: false },
      { name: "Спикер 2", isUnknown: true },
    ]);
  });
});

const MEETING = {
  transcript: "Спикер 1: Проверишь форму?\nСпикер 12: Проверю.\nСпикер 1: Отлично.",
  summary: "Форму проверят.",
  tasks: [
    { title: "Проверить форму", assignee: "Спикер 12", deadline: null, quote: "Спикер 12: Проверю." },
    { title: "Позвать всех", assignee: "Спикер 1", deadline: null, quote: "Отлично." },
  ],
};

describe("renameSpeaker", () => {
  it("меняет имя в тексте, цитатах и у задач, не задевая похожие метки", () => {
    const result = renameSpeaker(MEETING, "Спикер 1", "Аня");
    expect(result.transcript).toBe("Аня: Проверишь форму?\nСпикер 12: Проверю.\nАня: Отлично.");
    expect(result.tasks.map((task) => task.assignee)).toEqual(["Спикер 12", "Аня"]);
    expect(result.tasks[0].quote).toBe("Спикер 12: Проверю.");
  });

  it("исправляет имя, но не переписывает слова участников", () => {
    const meeting = { ...MEETING, transcript: "Аня: Привет\nБорис: Аня: так и запишем", tasks: [] };
    expect(renameSpeaker(meeting, "Аня", "Анна").transcript).toBe(
      "Анна: Привет\nБорис: Аня: так и запишем",
    );
  });

  it("знаки доллара в имени не ломают замену", () => {
    expect(renameSpeaker(MEETING, "Спикер 1", "$&").transcript).toContain("$&: Отлично.");
  });
});

describe("nameSpeakers", () => {
  it("подставляет имена, которые узнала модель, и пропускает пустые", () => {
    const result = nameSpeakers(MEETING, [
      { label: "Спикер 12", name: "Борис" },
      { label: "Спикер 1", name: " " },
      { label: "форму", name: "Мусор" },
    ]);
    expect(result.transcript).toBe("Спикер 1: Проверишь форму?\nБорис: Проверю.\nСпикер 1: Отлично.");
    expect(result.tasks[0]).toMatchObject({ assignee: "Борис", quote: "Борис: Проверю." });
  });
});
