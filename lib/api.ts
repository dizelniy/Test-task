import type { MeetingSummary } from "./schema";

/** Запрос к нашему серверу. Текст любой ошибки отсюда можно показывать пользователю. */
export async function requestSummary(
  transcript: string,
  signal: AbortSignal,
): Promise<MeetingSummary> {
  let response: Response;
  try {
    response = await fetch("/api/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript }),
      signal,
    });
  } catch {
    throw new Error("Нет связи с сервером. Проверьте интернет и повторите запрос.");
  }

  // Если сервер упал до нашего кода, вместо JSON придёт страница хостинга.
  const body = await response.json().catch(() => null);

  if (!response.ok || !body) {
    throw new Error(body?.error?.message ?? "Сервер не ответил. Повторите запрос.");
  }

  return body;
}
