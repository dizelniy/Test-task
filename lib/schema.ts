import { z } from "zod";

/** Примерно полтора-два часа разговора. Ограничение защищает от случайно вставленных книг и логов. */
export const MAX_TRANSCRIPT_LENGTH = 100_000;

/** Vercel принимает запросы до 4,5 МБ. Немного оставляем на служебные поля. */
export const MAX_AUDIO_SIZE = 4_300_000;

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
  summary: z.string().describe("Краткое резюме встречи: от одного до пяти предложений."),
  tasks: z.array(taskSchema).describe("Задачи в порядке появления. Пустой список, если их не было."),
});

export type MeetingTask = z.infer<typeof taskSchema>;
export type MeetingSummary = z.infer<typeof meetingSummarySchema>;

/**
 * Сервер отвечает построчно: каждая строка — отдельный JSON.
 * Сначала несколько раз приходит всё, что модель успела написать, в конце — готовый ответ или ошибка.
 */
export type SummaryEvent =
  | { type: "partial"; result: MeetingSummary }
  | { type: "done"; result: MeetingSummary }
  | { type: "error"; error: { code: string; message: string } };
