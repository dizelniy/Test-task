import type { MeetingSummary } from "./schema";

const pluralRules = new Intl.PluralRules("ru");

/** «1 слово», «3 слова», «11 слов». */
export function withNoun(count: number, [one, few, many]: readonly [string, string, string]) {
  const form = { one, few }[pluralRules.select(count) as "one" | "few"] ?? many;
  return `${count.toLocaleString("ru")} ${form}`;
}

export function countWords(text: string) {
  return text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
}

/** Текст для кнопки «Скопировать»: его можно сразу отправить в чат команды. */
export function summaryToText({ summary, tasks }: MeetingSummary) {
  const lines = tasks.map(({ title, assignee, deadline }, i) =>
    [`${i + 1}. ${title}`, assignee && `Отвечает: ${assignee}`, deadline && `Срок: ${deadline}`]
      .filter(Boolean)
      .join(". "),
  );

  return [
    "Резюме встречи",
    summary,
    "",
    "Задачи",
    ...(lines.length > 0 ? lines : ["На встрече не обсуждали задачи."]),
  ].join("\n");
}
