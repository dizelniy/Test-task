import { meetingSummarySchema, type MeetingSummary } from "./schema";

const partialSchema = meetingSummarySchema.partial();

/**
 * Читает ответ модели, пока он ещё не дописан.
 *
 * Модель пишет JSON слева направо: сначала резюме, потом задачи, в конце имена говорящих.
 * Чтобы прочитать оборванный JSON, дописываем недостающий конец. Недописанную задачу
 * пропускаем: полусловом она только запутает.
 * null означает, что показывать пока нечего.
 */
export function readPartial(json: string): MeetingSummary | null {
  const lastTaskEnd = json.lastIndexOf("}") + 1;

  return (
    tryRead(json) ?? // ответ дописан целиком
    tryRead(`${json.slice(0, lastTaskEnd)}]}`) ?? // идут задачи
    tryRead(`${json}]}`) ?? // список задач только начался
    tryRead(`${json}"}`) // идёт резюме
  );
}

function tryRead(json: string): MeetingSummary | null {
  try {
    const { data } = partialSchema.safeParse(JSON.parse(json));
    return data?.summary ? { summary: data.summary, tasks: data.tasks ?? [] } : null;
  } catch {
    return null;
  }
}
