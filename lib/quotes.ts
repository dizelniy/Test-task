export type Range = { start: number; end: number };
export type Segment = { start: number; text: string; tasks: number[] };

/** Символы, которые модель при копировании может заменить на похожие. */
const LOOKALIKES = ["[её]", "[-–—]", "[\"'«»„“”‘’]"];

/**
 * Ищет цитату в исходном тексте и возвращает её границы.
 * null означает, что такой фразы на встрече не было, и задачу стоит проверить.
 */
export function findQuote(text: string, quote: string): Range | null {
  const words = quote.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;

  const pattern = words.map((word) => [...word].map(charPattern).join("")).join("\\s+");
  const match = new RegExp(pattern, "iu").exec(text);

  return match && { start: match.index, end: match.index + match[0].length };
}

function charPattern(char: string) {
  const lookalike = LOOKALIKES.find((group) => new RegExp(group, "iu").test(char));
  return lookalike ?? char.replace(/[\\^$.*+?()[\]{}|/]/, "\\$&");
}

/**
 * Режет текст по границам цитат, чтобы каждый кусок можно было подсветить отдельно.
 * Индекс в `ranges` совпадает с номером задачи, поэтому null в списке остаётся на своём месте.
 */
export function splitByQuotes(text: string, ranges: (Range | null)[]): Segment[] {
  const bounds = new Set([0, text.length]);
  for (const range of ranges) {
    if (range) bounds.add(range.start).add(range.end);
  }

  const points = [...bounds].sort((a, b) => a - b);

  return points.slice(1).map((end, i) => {
    const start = points[i];
    const tasks = ranges.flatMap((range, index) =>
      range && range.start <= start && range.end >= end ? [index] : [],
    );
    return { start, text: text.slice(start, end), tasks };
  });
}
