export type RecordingPart = { audio: Blob; number: number; total: number };

/** Что присылает lib/recording.worker.ts. */
export type RecordingMessage =
  | { type: "part"; part: RecordingPart }
  | { type: "end" }
  | { type: "error"; message: string };

/**
 * Делит запись на части, готовые к отправке. Саму работу делает отдельный поток: пока одна часть
 * расшифровывается на сервере, он готовит следующую.
 *
 * `skip` — сколько частей уже расшифровано: их готовить заново не нужно.
 * Текст ошибки можно показывать пользователю.
 */
export async function* splitRecording(
  file: File,
  skip: number,
  signal: AbortSignal,
): AsyncGenerator<RecordingPart> {
  const worker = new Worker(new URL("./recording.worker.ts", import.meta.url), { type: "module" });

  // Поток сообщений работает как очередь: части ждут в ней, пока до них дойдёт очередь.
  const messages = new ReadableStream<RecordingMessage>({
    start(queue) {
      worker.onmessage = ({ data }: MessageEvent<RecordingMessage>) => queue.enqueue(data);
      worker.onerror = () => queue.error(new Error("Не получилось открыть запись. Обновите страницу."));
      signal.addEventListener("abort", () => queue.error(signal.reason));
    },
  });

  try {
    worker.postMessage({ file, skip });
    const reader = messages.getReader();
    while (true) {
      const { value: message } = await reader.read();
      if (!message || message.type === "end") return;
      if (message.type === "error") throw new Error(message.message);
      yield message.part;
    }
  } finally {
    worker.terminate();
  }
}
