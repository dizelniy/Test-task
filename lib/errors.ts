/** Все ошибки, которые может увидеть пользователь: HTTP-статус и текст в одном месте. */
const ERRORS = {
  empty: {
    status: 400,
    message: "Вставьте текст встречи: сейчас поле пустое.",
  },
  bad_request: {
    status: 400,
    message: "Сервер не смог прочитать запрос. Обновите страницу и попробуйте снова.",
  },
  too_long: {
    status: 413,
    message: "Текст слишком длинный. Разделите его на части и обработайте по очереди.",
  },
  too_large: {
    status: 413,
    message: "Запись слишком большая. Разделите её на части или сожмите в .mp3.",
  },
  refused: {
    status: 422,
    message: "Модель отказалась обрабатывать этот текст. Проверьте, что вставили расшифровку встречи.",
  },
  unreadable_audio: {
    status: 422,
    message: "Не получилось прочитать запись. Сохраните её в .mp3 или .m4a и попробуйте снова.",
  },
  too_many_requests: {
    status: 429,
    message: "Слишком много запросов подряд. Подождите несколько минут и повторите.",
  },
  not_configured: {
    status: 500,
    message: "Приложение не может подключиться к языковой модели. Сообщите об этом администратору.",
  },
  unexpected: {
    status: 500,
    message: "Не получилось обработать встречу. Повторите запрос.",
  },
  bad_answer: {
    status: 502,
    message: "Модель вернула неполный ответ. Повторите запрос.",
  },
  busy: {
    status: 503,
    message: "Языковая модель сейчас перегружена. Подождите минуту и повторите запрос.",
  },
  timeout: {
    status: 504,
    message: "Модель не ответила вовремя. Повторите запрос или сократите текст.",
  },
} as const;

export type ErrorCode = keyof typeof ERRORS;

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;

  constructor(code: ErrorCode, options?: { cause?: unknown }) {
    super(ERRORS[code].message, options);
    this.name = "AppError";
    this.code = code;
    this.status = ERRORS[code].status;
  }
}

/** Пишет подробности в лог сервера и возвращает то, что можно показать пользователю. */
export function reportError(place: string, reason: unknown) {
  const error = reason instanceof AppError ? reason : new AppError("unexpected", { cause: reason });

  // Текст встречи и запись в логи не попадают.
  if (error.status >= 500) console.error(`[${place}] ${error.code}`, error.cause);

  return { status: error.status, body: { code: error.code, message: error.message } };
}

export function errorResponse(place: string, reason: unknown) {
  const { status, body } = reportError(place, reason);
  return Response.json({ error: body }, { status });
}
