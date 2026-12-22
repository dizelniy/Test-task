import {
  ALL_FORMATS,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  Conversion,
  Input,
  OggOutputFormat,
  Output,
  Quality,
  type InputAudioTrack,
} from "mediabunny";
import type { RecordingMessage } from "./recording";

/** Файлы, которые сервис расшифровки понимает сам. */
const READY = /\.(wav|mp3|aac|ogg|oga|opus|m4a|mp4|flac|amr|mpeg)$/i;
/** Такой файл быстрее отправить как есть, чем сжимать. */
const SMALL = 20 * 1024 * 1024;
const MAX_DURATION = 2 * 60 * 60; // секунд
const MAX_SIZE = 1024 ** 3; // больше сервис не примет

const UNREADABLE =
  "Браузер не смог прочитать эту запись. Сохраните её в .mp3 или откройте страницу в Chrome.";

/** Ошибка, текст которой можно показать пользователю. */
class RecordingError extends Error {}

const send = (message: RecordingMessage) => self.postMessage(message);

self.onmessage = async ({ data: file }: MessageEvent<File>) => {
  try {
    send({ type: "ready", audio: await prepare(file) });
  } catch (error) {
    // Сообщения библиотеки написаны для разработчиков, поэтому показываем только свои.
    if (!(error instanceof RecordingError)) console.error(error);
    send({ type: "error", message: error instanceof RecordingError ? error.message : UNREADABLE });
  }
};

async function prepare(file: File): Promise<File> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const track = await findSound(input);
  if (track && (await track.computeDuration()) > MAX_DURATION) {
    throw new RecordingError("Запись длиннее двух часов. Разделите её на части и обработайте по очереди.");
  }

  const isReady = READY.test(file.name);
  if (isReady && file.size < SMALL) return file;

  // Сжимать звук умеют не все браузеры.
  if (track && (await track.canDecode()) && (await canEncodeAudio("opus").catch(() => false))) {
    return compress(input);
  }
  if (isReady && file.size < MAX_SIZE) return file;
  throw new RecordingError(UNREADABLE);
}

/** null, если формат неизвестен. Если файл прочитан, но звука в нём нет, сразу говорим об этом. */
async function findSound(input: Input): Promise<InputAudioTrack | null> {
  if (!(await input.canRead())) return null;
  const track = await input.getPrimaryAudioTrack();
  if (!track) throw new RecordingError("В этом файле нет звука.");
  return track;
}

/** Час встречи превращается примерно в 15 МБ. */
async function compress(input: Input) {
  const target = new BufferTarget();
  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new OggOutputFormat(), target }),
    tracks: "primary",
    video: { discard: true },
    // Для речи этого достаточно: распознаванию не нужны ни стерео, ни высокие частоты.
    audio: {
      codec: "opus",
      numberOfChannels: 1,
      sampleRate: 16_000,
      quality: new Quality({ bitrate: 32_000 }),
    },
    tags: {},
    showWarnings: false,
  });
  conversion.onProgress = (share) => send({ type: "progress", share });
  await conversion.execute();
  return new File([target.buffer!], "recording.ogg", { type: "audio/ogg" });
}
