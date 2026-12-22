const WEEKDAYS = ["воскресен", "понедельник", "вторник", "сред", "четверг", "пятниц", "суббот"];
const MONTHS = [
  "январ",
  "феврал",
  "март",
  "апрел",
  "ма[йя]",
  "июн",
  "июл",
  "август",
  "сентябр",
  "октябр",
  "ноябр",
  "декабр",
];

/**
 * Предлагает дату для срока, названного словами: «до среды», «завтра», «к 10 марта».
 * Это только подсказка: приложение не знает, когда была встреча, и просит человека проверить дату.
 * null означает, что дату по таким словам не понять.
 */
export function suggestDate(deadline: string, today = new Date()): string | null {
  const text = deadline.toLowerCase().replaceAll("ё", "е");
  const inDays = (days: number) => iso(today.getFullYear(), today.getMonth(), today.getDate() + days);

  if (/послезавтра/.test(text)) return inDays(2);
  if (/завтра/.test(text)) return inDays(1);
  if (/сегодня/.test(text)) return inDays(0);

  // «10 марта» или «10.03»
  const byName = text.match(new RegExp(`(\\d{1,2})(?:-?го)?\\s+(${MONTHS.join("|")})`));
  if (byName) {
    const month = MONTHS.findIndex((name) => new RegExp(`^${name}$`).test(byName[2]));
    return nearest(Number(byName[1]), month, today);
  }
  const byNumber = text.match(/(?<!\d)(\d{1,2})\.(\d{1,2})(?!\d)/);
  if (byNumber) return nearest(Number(byNumber[1]), Number(byNumber[2]) - 1, today);

  const weekday = WEEKDAYS.findIndex((name) => text.includes(name));
  // «В среду», сказанное в среду, — это следующая среда.
  if (weekday >= 0) return inDays((weekday - today.getDay() + 7) % 7 || 7);

  return null;
}

/** Ближайшая такая дата, сегодня или позже. */
function nearest(day: number, month: number, today: Date) {
  const isRealDate = new Date(2024, month, day).getMonth() === month;
  if (!isRealDate) return null;

  const date = iso(today.getFullYear(), month, day);
  const isPast = date < iso(today.getFullYear(), today.getMonth(), today.getDate());
  return isPast ? iso(today.getFullYear() + 1, month, day) : date;
}

/** Дата в виде 2026-12-31 по местному времени. Лишние дни переходят на следующий месяц. */
function iso(year: number, month: number, day: number) {
  const date = new Date(year, month, day);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}
