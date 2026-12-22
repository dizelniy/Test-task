import { describe, expect, it } from "vitest";
import { findQuote, splitByQuotes } from "@/lib/quotes";

describe("findQuote", () => {
  it("находит дословную цитату", () => {
    const text = "Созвонились. Аня подготовит макет.";
    const range = findQuote(text, "Аня подготовит макет");

    expect(range).not.toBeNull();
    expect(text.slice(range!.start, range!.end)).toBe("Аня подготовит макет");
  });

  it("не зависит от переносов, регистра, «ё», кавычек и тире", () => {
    const text = "Лев:\nпришлю  отчёт «Осень» — в среду";
    const range = findQuote(text, 'Пришлю отчет "Осень" - в среду');

    expect(range).not.toBeNull();
    expect(text.slice(range!.start, range!.end)).toBe("пришлю  отчёт «Осень» — в среду");
  });

  it("воспринимает спецсимволы регулярных выражений как обычный текст", () => {
    expect(findQuote("Бюджет (план) 10+5?", "(план) 10+5?")).toEqual({ start: 7, end: 19 });
  });

  it("возвращает null, если такой фразы в тексте не было или цитата пустая", () => {
    expect(findQuote("Аня подготовит макет.", "Борис проверит форму")).toBeNull();
    expect(findQuote("Аня подготовит макет.", "  ")).toBeNull();
  });
});

describe("splitByQuotes", () => {
  it("режет текст на куски и помнит, какой задаче принадлежит каждый", () => {
    const segments = splitByQuotes("0123456789", [{ start: 2, end: 4 }, null, { start: 6, end: 8 }]);

    expect(segments).toEqual([
      { start: 0, text: "01", tasks: [] },
      { start: 2, text: "23", tasks: [0] },
      { start: 4, text: "45", tasks: [] },
      { start: 6, text: "67", tasks: [2] },
      { start: 8, text: "89", tasks: [] },
    ]);
  });

  it("справляется с пересекающимися цитатами", () => {
    const segments = splitByQuotes("abcdef", [{ start: 0, end: 4 }, { start: 2, end: 6 }]);

    expect(segments).toEqual([
      { start: 0, text: "ab", tasks: [0] },
      { start: 2, text: "cd", tasks: [0, 1] },
      { start: 4, text: "ef", tasks: [1] },
    ]);
  });

  it("возвращает текст целиком, если цитат нет", () => {
    expect(splitByQuotes("abc", [])).toEqual([{ start: 0, text: "abc", tasks: [] }]);
  });
});
