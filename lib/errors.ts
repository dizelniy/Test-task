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
  refused: {
    status: 422,
    message: "Модель отказалась обрабатывать этот текст. Проверьте, что вставили расшифровку встречи.",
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
