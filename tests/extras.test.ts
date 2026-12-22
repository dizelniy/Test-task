import { afterEach, describe, expect, it, vi } from "vitest";
import { googleCalendarUrl, toCalendarFile } from "@/lib/calendar";
import { suggestDate } from "@/lib/dates";
import { toCsv, toMarkdown } from "@/lib/export";
import { findFillers } from "@/lib/fillers";
import { createShareLink, readShareLink } from "@/lib/share";

const TASK = {
  title: "Проверить форму, срочно",
  assignee: "Борис",
  deadline: "до пятницы",
  quote: 'Борис: "проверю форму"',
};
const SUMMARY = {
  summary: "Запуск в пятницу 🚀",
  tasks: [TASK, { title: "Продлить домен", assignee: null, deadline: null, quote: "продлить домен" }],
};

afterEach(() => vi.unstubAllGlobals());

describe("findFillers", () => {
  it("считает слова-паразиты и начинает с самых частых", () => {
    expect(findFillers("Ну, как  бы да. Ну вот, НУ. Короче, как бы всё.")).toEqual([
      { text: "ну", count: 3 },
      { text: "как бы", count: 2 },
      { text: "вот", count: 1 },
      { text: "короче", count: 1 },
    ]);
  });

  it("не находит их внутри других слов", () => {
    expect(findFillers("Нужно вотировать типаж. Кто-нибудь, вот-вот начнём.")).toEqual([]);
  });
});

describe("suggestDate", () => {
  const today = new Date(2026, 11, 22, 23, 30); // вторник, 22 декабря 2026

  it.each([
    ["сегодня до вечера", "2026-12-22"],
    ["завтра", "2026-12-23"],
    ["послезавтра", "2026-12-24"],
    ["до среды", "2026-12-23"],
    ["к пятнице", "2026-12-25"],
    ["во вторник", "2026-12-29"],
    ["до 10 марта", "2027-03-10"],
    ["к 31-го декабря", "2026-12-31"],
    ["7 мая", "2027-05-07"],
    ["25.12", "2026-12-25"],
  ])("%s", (deadline, date) => {
    expect(suggestDate(deadline, today)).toBe(date);
  });

  it.each(["до запуска", "как можно скорее", "31 февраля", "версия 2.45"])(
    "не гадает: %s",
    (deadline) => {
      expect(suggestDate(deadline, today)).toBeNull();
    },
  );
});

describe("календарь", () => {
  it("заполняет событие на весь день в Google Календаре", () => {
    const url = new URL(googleCalendarUrl(TASK, "2026-12-31"));

    expect(url.searchParams.get("text")).toBe(TASK.title);
    expect(url.searchParams.get("dates")).toBe("20261231/20270101");
  });

  it("создаёт файл .ics с короткими строками и без опасных знаков", () => {
    const file = toCalendarFile(TASK, "2026-12-25", new Date("2026-12-22T10:00:00Z"));

    expect(file).toContain("DTSTART;VALUE=DATE:20261225\r\nDTEND;VALUE=DATE:20261226");
    expect(file.replaceAll("\r\n ", "")).toContain("SUMMARY:Проверить форму\\, срочно");
    for (const line of file.split("\r\n")) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
  });
});

describe("выгрузка", () => {
  it("собирает таблицу, которую поймут Excel и трекеры", () => {
    expect(toCsv([TASK, { ...TASK, title: "=СУММ(A1)", quote: "" }]).split("\r\n")).toEqual([
      "\uFEFFЗадача,Ответственный,Срок,Фраза со встречи",
      '"Проверить форму, срочно",Борис,до пятницы,"Борис: ""проверю форму"""',
      "'=СУММ(A1),Борис,до пятницы,",
    ]);
  });

  it("собирает список с галочками", () => {
    const text = toMarkdown(SUMMARY, (i) => i === 1);

    expect(text).toContain("- [ ] Проверить форму, срочно (Борис, срок: до пятницы)");
    expect(text).toContain("- [x] Продлить домен\n");
  });
});

describe("ссылка на итоги", () => {
  it("хранит итоги, но не цитаты из разговора", async () => {
    vi.stubGlobal("location", { origin: "https://example.com" });
    const link = new URL(await createShareLink(SUMMARY));

    expect(link.pathname).toBe("/share");
    expect(await readShareLink(link.hash)).toEqual({
      summary: SUMMARY.summary,
      tasks: SUMMARY.tasks.map((task) => ({ ...task, quote: "" })),
    });
  });

  it.each(["", "#", "#abc", "#%%%", "#q1bKSM1RslIqLU4tUtJRSkxOLFKqBQA"])(
    "не падает на испорченной ссылке: %s",
    async (hash) => {
      expect(await readShareLink(hash)).toBeNull();
    },
  );
});
