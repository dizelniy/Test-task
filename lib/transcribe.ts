import OpenAI, { toFile } from "openai";
import { AppError } from "./errors";

const MODEL = "gpt-transcribe";

/**
 * Единственное место, которое знает о модели для распознавания речи.
 * `before` — конец предыдущей части: с ним модель не теряет имена и термины на стыке.
 */
export async function transcribe(audio: Blob, before: string, signal?: AbortSignal) {
  if (!process.env.OPENAI_API_KEY) {
    throw new AppError("not_configured", { cause: "Не задана переменная OPENAI_API_KEY" });
  }

  const client = new OpenAI({ timeout: 120_000, maxRetries: 1 });

  try {
    const { text } = await client.audio.transcriptions.create(
      {
        model: MODEL,
        file: await toFile(audio, `recording.${extensionOf(audio.type)}`),
        prompt: before || undefined,
        response_format: "json",
      },
      { signal },
    );
    return text.trim();
  } catch (error) {
    throw toAppError(error);
  }
}

/** Формат модель узнаёт по расширению файла. */
function extensionOf(type: string) {
  const subtype = type.split(";")[0].split("/")[1] ?? "";
  return { mpeg: "mp3", mp3: "mp3", mp4: "m4a", "x-m4a": "m4a", wav: "wav", "x-wav": "wav", ogg: "ogg" }[
    subtype
  ] ?? "webm";
}

function toAppError(error: unknown) {
  if (error instanceof OpenAI.APIConnectionTimeoutError) return new AppError("timeout");

  if (error instanceof OpenAI.APIError) {
    switch (error.status) {
      case 400:
      case 415:
        return new AppError("unreadable_audio", { cause: error });
      case 401:
      case 403:
      case 404:
        return new AppError("not_configured", { cause: error });
      case 413:
        return new AppError("too_large", { cause: error });
      case 429:
        // Тем же кодом OpenAI сообщает, что закончились деньги. Ждать тогда бесполезно.
        return new AppError(error.code === "insufficient_quota" ? "not_configured" : "busy", {
          cause: error,
        });
      case 503:
        return new AppError("busy", { cause: error });
    }
  }

  return new AppError("unexpected", { cause: error });
}
