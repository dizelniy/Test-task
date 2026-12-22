/** Слова, без которых смысл не меняется. Список можно дополнять. */
const FILLERS = [
  "ну",
  "вот",
  "короче",
  "типа",
  "как бы",
  "как-то",
  "в общем",
  "вообще",
  "в принципе",
  "на самом деле",
  "так сказать",
  "скажем так",
  "это самое",
  "то есть",
  "по сути",
  "грубо говоря",
  "если честно",
  "собственно",
  "буквально",
  "слушайте",
  "смотрите",
  "угу",
  "ага",
  "окей",
  "меня слышно",
  "меня видно",
  "всем привет",
];

export type Filler = { text: string; count: number };

const pattern = new RegExp(
  `(?<![\\p{L}\\p{N}-])(?:${FILLERS.map((filler) => filler.replace(" ", "\\s+")).join("|")})(?![\\p{L}\\p{N}-])`,
  "giu",
);

/** Находит в тексте «воду» и считает её. Самые частые слова идут первыми. */
export function findFillers(text: string): Filler[] {
  const counts = new Map<string, number>();
  for (const [match] of text.matchAll(pattern)) {
    const filler = match.toLowerCase().replace(/\s+/g, " ");
    counts.set(filler, (counts.get(filler) ?? 0) + 1);
  }

  return [...counts]
    .map(([text, count]) => ({ text, count }))
    .sort((a, b) => b.count - a.count);
}
