import type { MeetingAnswer, MeetingSummary, SummaryEvent } from "./schema";

/**
 * Запросы к нашему серверу. Текст любой ошибки отсюда можно показывать пользователю.
 */

/** Отправляет текст встречи. Пока модель пишет ответ, `onPartial` получает то, что уже готово. */
export async function requestSummary(
  transcript: string,
  signal: AbortSignal,
  onPartial: (result: MeetingSummary) => void,
): Promise<MeetingAnswer> {
  const response = await send("/api/summarize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ transcript }),
    signal,
  });

  try {
    for await (const line of readLines(response.body!)) {
      const event: SummaryEvent = JSON.parse(line);
      if (event.type === "partial") onPartial(event.result);
      if (event.type === "done") return event.result;
      if (event.type === "error") throw new ServerError(event.error.message);
    }
  } catch (error) {
    if (error instanceof ServerError) throw error;
  }
  // Последняя строка так и не пришла: связь оборвалась на середине ответа.
  throw new Error("Связь прервалась, и ответ не дошёл целиком. Повторите запрос.");
}

/** Просит временный ключ, с которым запись можно отправить на расшифровку. */
export async function requestSpeechKey(signal: AbortSignal): Promise<string> {
  const response = await send("/api/speech-key", { method: "POST", signal });
  return (await response.json()).key;
}

class ServerError extends Error {}

async function send(url: string, options: RequestInit) {
  let response: Response;
  try {
    response = await fetch(url, options);
  } catch {
    throw new Error("Нет связи с сервером. Проверьте интернет и повторите запрос.");
  }

  if (!response.ok) {
    // Если сервер упал до нашего кода, вместо JSON придёт страница хостинга.
    const body = await response.json().catch(() => null);
    throw new Error(body?.error?.message ?? "Сервер не ответил. Повторите запрос.");
  }
  return response;
}

async function* readLines(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let rest = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = (rest + decoder.decode(value, { stream: true })).split("\n");
    rest = lines.pop()!;
    yield* lines;
  }
  if (rest.trim()) yield rest;
}
