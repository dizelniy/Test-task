import OpenAI from "openai";
import { zodResponseFormat } from "openai/helpers/zod";
import { AppError } from "./errors";
import { cutJson, readPartial } from "./partial";
import { buildUserMessage, SYSTEM_PROMPT } from "./prompt";
import { meetingSummarySchema, type MeetingAnswer, type MeetingSummary } from "./schema";

/** Любую другую модель с openrouter.ai/models можно указать в AI_MODEL. */
const MODEL = process.env.AI_MODEL || "anthropic/claude-haiku-5.5";

/** Дольше ждать нет смысла: на пятой минуте Vercel оборвёт запрос сам. */
const TIMEOUT = 240_000;

/** Настройки OpenRouter, которых нет в типах SDK. */
const OPENROUTER_OPTIONS = {
  // На "low" модель иногда теряла задачи и сроки. Сами рассуждения нам не нужны.
  reasoning: { effort: "medium", exclude: true },
};

type Options = {
  /** Пользователь отменил запрос или закрыл страницу. */
  signal?: AbortSignal;
  /** Вызывается каждый раз, когда модель дописала что-то новое. */
  onPartial?: (result: MeetingSummary) => void;
};

/**
 * Единственное место в проекте, которое знает о языковой модели.
 *
 * Запрос идёт через OpenRouter: у него один адрес и один формат для моделей Anthropic,
 * OpenAI и DeepSeek. Формат тот же, что у OpenAI, поэтому подходит их SDK.
 */
export async function summarizeMeeting(
  transcript: string,
  { signal, onPartial }: Options = {},
): Promise<MeetingAnswer> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new AppError("not_configured", { cause: "Не задана переменная OPENROUTER_API_KEY" });
  }

  const client = new OpenAI({
    apiKey,
    baseURL: "https://openrouter.ai/api/v1",
    timeout: 100_000,
    maxRetries: 1, // при сбое сети и перегрузке SDK повторит запрос сам
  });
  const timeout = AbortSignal.timeout(TIMEOUT);

  try {
    const stream = await client.chat.completions.create(
      {
        model: MODEL,
        max_tokens: 16_000,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: buildUserMessage(transcript) },
        ],
        response_format: zodResponseFormat(meetingSummarySchema, "meeting"),
        stream: true,
        ...OPENROUTER_OPTIONS,
      },
      { signal: signal ? AbortSignal.any([signal, timeout]) : timeout },
    );

    let answer = "";
    let shown = "";
    let finishReason: string | null = null;

    for await (const { choices } of stream) {
      finishReason = choices[0]?.finish_reason ?? finishReason;
      const text = choices[0]?.delta?.content;
      if (!text) continue;

      answer += text;
      const partial = readPartial(answer);
      const next = JSON.stringify(partial);
      if (!partial || next === shown) continue;
      shown = next;
      onPartial?.(partial);
    }

    // Отменённый запрос SDK завершает молча, как будто ответ закончился.
    if (timeout.aborted) throw new AppError("timeout");
    if (finishReason === "content_filter") throw new AppError("refused");
    if (finishReason !== "stop") {
      throw new AppError("bad_answer", { cause: `finish_reason: ${finishReason}` });
    }
    return readAnswer(answer);
  } catch (error) {
    if (timeout.aborted) throw new AppError("timeout");
    throw toAppError(error);
  }
}

/** Не каждая модель строго соблюдает схему, поэтому ответ проверяем сами. */
function readAnswer(answer: string): MeetingAnswer {
  try {
    return meetingSummarySchema.parse(JSON.parse(cutJson(answer)));
  } catch {
    // Саму ошибку не сохраняем: в ней может быть кусок ответа, а он не должен попасть в логи.
    throw new AppError("bad_answer", { cause: "Ответ модели не соответствует схеме" });
  }
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;

  if (error instanceof OpenAI.APIConnectionTimeoutError) {
    return new AppError("timeout", { cause: error });
  }

  if (error instanceof OpenAI.APIError) {
    // Саму ошибку не сохраняем: в ней кусок текста встречи, а он не должен попасть в логи.
    if (isFlagged(error)) return new AppError("refused");

    // Если сбой случился посреди ответа, HTTP-статус уже 200, а настоящий лежит в code.
    switch (error.status ?? Number(error.code)) {
      case 401: // неверный ключ
      case 402: // закончились деньги на счёте
      case 403: // закончился лимит ключа или ему запрещена эта модель
      case 404: // модель убрали или она недоступна с настройками приватности
        return new AppError("not_configured", { cause: error });
      case 413:
        return new AppError("too_long", { cause: error });
      case 429:
        return new AppError(isDailyLimit(error) ? "daily_limit" : "busy", { cause: error });
      case 502:
      case 503:
        return new AppError("busy", { cause: error });
      case 408:
      case 504:
        return new AppError("timeout", { cause: error });
    }
  }

  return new AppError("unexpected", { cause: error });
}

/** Текст отклонила модерация. Код у неё тоже 403, но в ответе перечислены причины. */
function isFlagged({ error }: InstanceType<typeof OpenAI.APIError>) {
  return Array.isArray((error as { metadata?: { reasons?: unknown } } | undefined)?.metadata?.reasons);
}

/**
 * У бесплатных моделей два лимита: на минуту и на день. Какой сработал, видно по времени,
 * когда он обнулится. При дневном повторять запрос через минуту бесполезно.
 */
function isDailyLimit({ headers }: InstanceType<typeof OpenAI.APIError>) {
  return Number(headers?.get("x-ratelimit-reset")) - Date.now() > 5 * 60_000;
}
