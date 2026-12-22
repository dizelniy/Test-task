import { z } from "zod";

/** Примерно полтора-два часа разговора. Ограничение защищает от случайно вставленных книг и логов. */
export const MAX_TRANSCRIPT_LENGTH = 100_000;

/**
 * Одна схема на весь проект. По ней модель обязана построить ответ,
 * сервер его проверяет, а интерфейс получает из неё типы.
 */
const taskSchema = z.object({
  title: z.string().describe("Что сделать. Начинается с глагола, без имени и срока."),
  assignee: z
    .string()
    .nullable()
    .describe("Кто отвечает, имя в именительном падеже. null, если на встрече не назвали."),
  deadline: z
    .string()
    .nullable()
    .describe("Срок этой задачи словами участников. null, если на встрече не назвали."),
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
