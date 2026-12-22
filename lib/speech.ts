import {
  BatchClient,
  SpeechmaticsJobFailedError,
  SpeechmaticsNetworkError,
  SpeechmaticsResponseError,
  SpeechmaticsUnexpectedResponse,
  type CreateJobConfig,
} from "@speechmatics/batch-client";
import { requestSpeechKey } from "./api";
import { prepareRecording } from "./recording";
import { toDialogue } from "./speakers";

/** Что сейчас происходит с записью. Доля готового известна только у подготовки. */
export type SpeechStage =
  | { name: "preparing"; share: number }
  | { name: "sending" }
  | { name: "listening" };

const CONFIG: CreateJobConfig = {
  transcription_config: {
    model: "enhanced",
    language: "auto",
    diarization: "speaker",
    // Обычно здесь 0,5, но так сервис сливает в один даже мужской и женский голос.
    speaker_diarization_config: { speaker_sensitivity: 0.9 },
  },
  // По короткой записи язык не всегда понятен. Тогда считаем, что говорят по-русски.
  language_identification_config: {
    low_confidence_action: "use_default_language",
    default_language: "ru",
  },
};

type Job = { service: BatchClient; id: string };

/** Записи, которые уже у сервиса. Если связь оборвётся, повтор не отправит файл заново. */
const jobs = new WeakMap<File, Job>();

/**
 * Превращает запись в текст, где подписано, кто говорит.
 *
 * Файл идёт из браузера прямо в Speechmatics: через наш сервер он бы не прошёл, Vercel принимает
 * запросы только до 4,5 МБ. Сервису нужна вся запись сразу, иначе он не свяжет голос из начала
 * встречи с тем же голосом в конце.
 *
 * Текст ошибки отсюда можно показывать пользователю.
 */
export async function transcribe(
  file: File,
  signal: AbortSignal,
  onStage: (stage: SpeechStage) => void,
): Promise<string> {
  try {
    const job = jobs.get(file) ?? (await send(file, signal, onStage));
    jobs.set(file, job);

    onStage({ name: "listening" });
    const text = toDialogue(await waitForWords(job, signal));
    if (!text) throw new Error("В записи не слышно речи. Проверьте файл или запишите ещё раз.");

    forget(file);
    return text;
  } catch (error) {
    if (!(error instanceof SpeechmaticsNetworkError)) forget(file);
    throw explain(error);
  }
}

async function send(
  file: File,
  signal: AbortSignal,
  onStage: (stage: SpeechStage) => void,
): Promise<Job> {
  onStage({ name: "preparing", share: 0 });
  const audio = await prepareRecording(file, signal, (share) =>
    onStage({ name: "preparing", share }),
  );

  onStage({ name: "sending" });
  const service = new BatchClient({
    apiKey: await requestSpeechKey(signal),
    apiUrl: "https://eu1.asr.api.speechmatics.com",
    appId: "suhoy-ostatok",
  });
  const { id } = await service.createTranscriptionJob(audio, CONFIG, { signal });
  return { service, id };
}

async function waitForWords({ service, id }: Job, signal: AbortSignal) {
  while (true) {
    // Сервис отвечает, когда текст готов, но держит запрос не дольше 30 секунд.
    const { job } = await service.getJob(id, { wait: 30, signal });
    if (job.status === "done") break;
    if (job.status !== "running") throw new SpeechmaticsJobFailedError(id, job.status, job);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  const { results } = await service.getJobResult(id, "json-v2", { signal });
  return results;
}

/** Удаляет запись и текст у сервиса, иначе они хранились бы там неделю. */
function forget(file: File) {
  const job = jobs.get(file);
  jobs.delete(file);
  job?.service.deleteJob(job.id, { force: true }).catch(() => {});
}

function explain(error: unknown) {
  if (error instanceof SpeechmaticsNetworkError) {
    return new Error("Нет связи с сервисом расшифровки. Проверьте интернет и повторите запрос.");
  }
  if (error instanceof SpeechmaticsJobFailedError) {
    return new Error("Не получилось разобрать запись. Сохраните её в .mp3 или .m4a и попробуйте снова.");
  }
  if (
    error instanceof SpeechmaticsResponseError ||
    error instanceof SpeechmaticsUnexpectedResponse
  ) {
    console.error(error);
    return new Error("Сервис расшифровки сейчас не отвечает. Повторите запрос или вставьте текст встречи.");
  }
  // Остальные ошибки наши, с готовым понятным текстом.
  return error;
}
