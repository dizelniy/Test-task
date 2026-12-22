import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AppError } from "./errors";
import { readPartial } from "./partial";
import { buildUserMessage, SYSTEM_PROMPT } from "./prompt";
import { meetingSummarySchema, type MeetingAnswer, type MeetingSummary } from "./schema";

const MODEL = "claude-opus-5-6";

/** Дольше ждать нет смысла: на пятой минуте Vercel оборвёт запрос сам. */
const TIMEOUT = 240_000;

type Options = {
  /** Пользователь отменил запрос или закрыл страницу. */
  signal?: AbortSignal;
  /** Вызывается каждый раз, когда модель дописала что-то новое. */
  onPartial?: (result: MeetingSummary) => void;
};

/**
 * Единственное место в проекте, которое знает о языковой модели.
 * Чтобы сменить провайдера, достаточно переписать этот файл.
 */
export async function summarizeMeeting(
  transcript: string,
  { signal, onPartial }: Options = {},
): Promise<MeetingAnswer> {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new AppError("not_configured", { cause: "Не задана переменная ANTHROPIC_API_KEY" });
  }

  // Повтор при сбоях сети и перегрузке SDK делает сам.
  const client = new Anthropic({ timeout: 100_000, maxRetries: 1 });
  const timeout = AbortSignal.timeout(TIMEOUT);

  try {
    const stream = client.beta.messages.stream(
      {
        model: MODEL,
        max_tokens: 16_000,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: buildUserMessage(transcript) }],
        output_config: {
          effort: "medium",
          // Ответ обязан соответствовать схеме, поэтому его не нужно вырезать из свободного текста.
          format: betaZodOutputFormat(meetingSummarySchema),
        },
        // Если основная модель ошибочно откажется от безобидного текста, ответит запасная.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
      },
      { signal: signal ? AbortSignal.any([signal, timeout]) : timeout },
    );

    let answer = "";
    let shown = "";
    stream.on("text", (delta) => {
      answer += delta;
      const partial = readPartial(answer);
      const next = JSON.stringify(partial);
      if (!partial || next === shown) return;
      shown = next;
      onPartial?.(partial);
    });

    const response = await stream.finalMessage();

    if (response.stop_reason === "refusal") throw new AppError("refused");
    if (response.stop_reason !== "end_turn" || !response.parsed_output) {
      throw new AppError("bad_answer", { cause: `stop_reason: ${response.stop_reason}` });
    }

    return response.parsed_output;
  } catch (error) {
    if (timeout.aborted) throw new AppError("timeout");
    throw toAppError(error);
  }
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof Anthropic.APIConnectionTimeoutError) {
    return new AppError("timeout", { cause: error });
  }

  if (error instanceof Anthropic.APIError) {
    // Если сбой случился посреди ответа, HTTP-статуса нет, есть только название ошибки.
    if (error.type === "overloaded_error") return new AppError("busy", { cause: error });

    switch (error.status) {
      case 401: // неверный ключ
      case 402: // закончились деньги на счёте
      case 403: // ключу запрещена эта модель
      case 404: // модель недоступна
        return new AppError("not_configured", { cause: error });
      case 413:
        return new AppError("too_long", { cause: error });
      case 429:
      case 529:
        return new AppError("busy", { cause: error });
      case 504:
        return new AppError("timeout", { cause: error });
      default:
        return new AppError("unexpected", { cause: error });
    }
  }

  // Остальные ошибки SDK: ответ оборвался, и его нельзя прочитать по схеме.
  // Саму ошибку не сохраняем: в ней может быть кусок ответа, а он не должен попасть в логи.
  if (error instanceof Anthropic.AnthropicError) {
    return new AppError("bad_answer", { cause: "Ответ модели не соответствует схеме" });
  }

  return new AppError("unexpected", { cause: error });
}
