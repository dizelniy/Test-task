/** Что присылает lib/recording.worker.ts. */
export type RecordingMessage =
  | { type: "progress"; share: number }
  | { type: "ready"; audio: File }
  | { type: "error"; message: string };

/**
 * Готовит запись к отправке: из видео остаётся только звук, а длинный файл сжимается.
 * Работает отдельный поток, поэтому страница не замирает. Текст ошибки можно показывать пользователю.
 */
export function prepareRecording(
  file: File,
  signal: AbortSignal,
  onProgress: (share: number) => void,
): Promise<File> {
  const worker = new Worker(new URL("./recording.worker.ts", import.meta.url), { type: "module" });

  return new Promise<File>((resolve, reject) => {
    worker.onmessage = ({ data }: MessageEvent<RecordingMessage>) => {
      if (data.type === "progress") onProgress(data.share);
      if (data.type === "ready") resolve(data.audio);
      if (data.type === "error") reject(new Error(data.message));
    };
    worker.onerror = () => reject(new Error("Не получилось открыть запись. Обновите страницу."));
    signal.addEventListener("abort", () => reject(signal.reason));
    worker.postMessage(file);
  }).finally(() => worker.terminate());
}
