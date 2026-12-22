import { splitRecording } from "./recording";
import type { MeetingSummary, SummaryEvent } from "./schema";

/**
 * Запросы к нашему серверу. Текст любой ошибки отсюда можно показывать пользователю.
 */

/** Отправляет текст встречи. Пока модель пишет ответ, `onPartial` получает то, что уже готово. */
export async function requestSummary(
  transcript: string,
  signal: AbortSignal,
  onPartial: (result: MeetingSummary) => void,
): Promise<MeetingSummary> {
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

export type TranscriptionProgress = { part: number; total: number; text: string };

/** Расшифрованные части записи. Если на пятой случится сбой, повтор начнётся с неё, а не сначала. */
const finishedParts = new WeakMap<File, string[]>();

/** Превращает запись в текст, часть за частью. */
export async function requestTranscript(
  file: File,
  signal: AbortSignal,
  onProgress: (progress: TranscriptionProgress) => void,
): Promise<string> {
  const texts = finishedParts.get(file) ?? [];
  finishedParts.set(file, texts);

  for await (const { audio, number, total } of splitRecording(file, texts.length, signal)) {
    onProgress({ part: number, total, text: texts.join("\n\n") });

    const form = new FormData();
    form.set("audio", audio);
    form.set("before", texts.at(-1)?.slice(-400) ?? "");
    const response = await send("/api/transcribe", { method: "POST", body: form, signal });
    const { text } = await response.json();
    texts.push(text);
  }

  const transcript = texts.join("\n\n").trim();
  if (!transcript) throw new Error("В записи не слышно речи. Проверьте файл или запишите ещё раз.");
  return transcript;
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
