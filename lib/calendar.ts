import type { MeetingTask } from "./schema";

/** Ссылка на Google Календарь с заполненной формой события. Доступ к календарю не нужен. */
export function googleCalendarUrl(task: MeetingTask, date: string) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: task.title,
    dates: `${compact(date)}/${compact(nextDay(date))}`,
    details: description(task),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Событие на весь день в формате .ics: его понимают календари Apple, Яндекса и Outlook. */
export function toCalendarFile(task: MeetingTask, date: string, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Suhoy ostatok//RU",
    "BEGIN:VEVENT",
    `UID:${stamp}-${compact(date)}@suhoy-ostatok`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(date))}`,
    `SUMMARY:${escapeText(task.title)}`,
    `DESCRIPTION:${escapeText(description(task))}`,
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ]
    .map(foldLine)
    .join("\r\n");
}

function description({ assignee, deadline }: MeetingTask) {
  return [assignee && `Отвечает: ${assignee}`, deadline && `Срок со встречи: ${deadline}`]
    .filter(Boolean)
    .join("\n");
}

function compact(date: string) {
  return date.replaceAll("-", "");
}

function nextDay(date: string) {
  const next = new Date(`${date}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function escapeText(text: string) {
  return text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
}

/** Стандарт требует переносить строки длиннее 75 байт. Кириллица занимает по два байта на букву. */
function foldLine(line: string) {
  return line.match(/.{1,36}/gu)?.join("\r\n ") ?? "";
}
