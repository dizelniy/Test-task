import { z } from "zod";

/** Примерно полтора-два часа разговора. Ограничение защищает от случайно вставленных книг и логов. */
export const MAX_TRANSCRIPT_LENGTH = 100_000;

/** Вместо null модель иногда пишет словами, что ответа нет: «Не назвали», «Срок не указан», «—». */
const NO_ANSWER = /^((\S+ )?(не (назв|указ|определ|извест)\S*|неизвест\S*)|null|нет|[-–—]*)$/i;
/** В речи без подписей она может принять за имя местоимение. */
const PRONOUN = /^(я|ты|вы|он|она|они|кто-то|кто-нибудь)$/i;

const emptyIf = (pattern: RegExp) => (text: string | null) =>
  text === null || pattern.test(text.trim()) ? null : text;

/**
 * Одна схема на весь проект. По ней модель обязана построить ответ,
 * сервер его проверяет, а интерфейс получает из неё типы.
 */
const taskSchema = z.object({
  title: z.string().describe("Что сделать. Начинается с глагола, без имени и срока."),
  assignee: z
    .string()
    .nullable()
    .overwrite(emptyIf(NO_ANSWER))
    .overwrite(emptyIf(PRONOUN))
    .describe("Кто отвечает: имя в именительном падеже, не местоимение. Если имени в тексте нет, null."),
  deadline: z
    .string()
    .nullable()
    .overwrite(emptyIf(NO_ANSWER))
    .describe("Срок этой задачи словами из текста. Если срока в тексте нет, null."),
  quote: z.string().describe("Дословный фрагмент расшифровки, из которого взята задача."),
});

export const meetingSummarySchema = z.object({
  summary: z
    .string()
    .describe(
      "Что решили и что осталось нерешённым: от одного до пяти предложений. Без поручений и меток голосов.",
    ),
  tasks: z.array(taskSchema).describe("Задачи в порядке появления. Пустой список, если их не было."),
  speakers: z
    .array(
      z.object({
        label: z.string().describe("Метка из расшифровки, например «Спикер 1»."),
        name: z.string().describe("Имя этого человека, как к нему обращались на встрече."),
      }),
    )
    .describe("Имена для меток вроде «Спикер 1». Только те, что точно ясны из разговора."),
});

export type MeetingTask = z.infer<typeof taskSchema>;
/** Ответ модели целиком. */
export type MeetingAnswer = z.infer<typeof meetingSummarySchema>;
/** То, что видит пользователь. */
export type MeetingSummary = Omit<MeetingAnswer, "speakers">;

/**
 * Сервер отвечает построчно: каждая строка — отдельный JSON.
 * Сначала несколько раз приходит всё, что модель успела написать, в конце — готовый ответ или ошибка.
 */
export type SummaryEvent =
  | { type: "partial"; result: MeetingSummary }
  | { type: "done"; result: MeetingAnswer }
  | { type: "error"; error: { code: string; message: string } };
