import {
  ALL_FORMATS,
  AudioSampleSink,
  BlobSource,
  BufferTarget,
  canEncodeAudio,
  Conversion,
  Input,
  Output,
  Quality,
  WebMOutputFormat,
  type InputAudioTrack,
} from "mediabunny";
import type { RecordingMessage, RecordingPart } from "./recording";
import { MAX_AUDIO_SIZE } from "./schema";

/**
 * Готовит запись к отправке: достаёт звук (в том числе из видео), сжимает и режет на части
 * по десять минут. Час встречи превращается примерно в 12 МБ, а часть помещается в один запрос.
 *
 * Работает в отдельном потоке, поэтому страница в это время не замирает.
 */

const PART = 10 * 60; // секунд
const MAX_DURATION = 2 * 60 * 60;

const UNREADABLE =
  "Браузер не смог прочитать эту запись. Сохраните её в .mp3 или откройте страницу в Chrome.";

/** Ошибка, текст которой можно показать пользователю. */
class RecordingError extends Error {}

self.onmessage = async ({ data }: MessageEvent<{ file: File; skip: number }>) => {
  const send = (message: RecordingMessage) => self.postMessage(message);
  try {
    for await (const part of split(data.file, data.skip)) send({ type: "part", part });
    send({ type: "end" });
  } catch (error) {
    // Сообщения библиотеки написаны для разработчиков, поэтому показываем только свои.
    if (!(error instanceof RecordingError)) console.error(error);
    send({ type: "error", message: error instanceof RecordingError ? error.message : UNREADABLE });
  }
};

async function* split(file: File, skip: number): AsyncGenerator<RecordingPart> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS });
  const track = await findSound(input);
  const canCompress =
    track && (await track.canDecode()) && (await canEncodeAudio("opus").catch(() => false));

  if (!canCompress) {
    // Старый браузер не умеет сжимать звук. Короткую запись всё равно можно отправить как есть.
    if (file.size > MAX_AUDIO_SIZE) throw new RecordingError(UNREADABLE);
    yield { audio: file, number: 1, total: 1 };
    return;
  }

  const duration = await track.computeDuration();
  if (duration > MAX_DURATION) {
    throw new RecordingError("Запись длиннее двух часов. Разделите её на части и обработайте по очереди.");
  }

  const cuts = [0];
  for (let time = PART; time < duration - 30; time += PART) cuts.push(await findPause(track, time));
  cuts.push(duration);

  const total = cuts.length - 1;
  for (let i = skip; i < total; i++) {
    yield { audio: await compress(input, cuts[i], cuts[i + 1]), number: i + 1, total };
  }
}

/** null, если формат неизвестен. Если файл прочитан, но звука в нём нет, сразу говорим об этом. */
async function findSound(input: Input): Promise<InputAudioTrack | null> {
  if (!(await input.canRead())) return null;
  const track = await input.getPrimaryAudioTrack();
  if (!track) throw new RecordingError("В этом файле нет звука.");
  return track;
}

async function compress(input: Input, start: number, end: number) {
  const target = new BufferTarget();
  const conversion = await Conversion.init({
    input,
    output: new Output({ format: new WebMOutputFormat(), target }),
    trim: { start, end },
    tracks: "primary",
    video: { discard: true },
    // Для речи этого достаточно: распознаванию не нужны ни стерео, ни высокие частоты.
    audio: {
      codec: "opus",
      numberOfChannels: 1,
      sampleRate: 16_000,
      quality: new Quality({ bitrate: 24_000 }),
    },
    tags: {},
    showWarnings: false,
  });
  await conversion.execute();
  return new Blob([target.buffer!], { type: "audio/webm" });
}

/** Ищет рядом с нужной секундой самое тихое место, чтобы не разрезать слово пополам. */
async function findPause(track: InputAudioTrack, time: number) {
  let quietest = { time, volume: Infinity };

  for await (const sample of new AudioSampleSink(track).samples(time - 5, time + 5)) {
    const values = new Float32Array(sample.numberOfFrames);
    sample.copyTo(values, { planeIndex: 0, format: "f32-planar" });
    const { timestamp, sampleRate } = sample;
    sample.close();

    // Короткие куски оцениваем целиком, длинные — окнами по 0,2 секунды.
    const window = Math.round(sampleRate * 0.2);
    for (let start = 0; start < values.length; start += window) {
      const piece = values.subarray(start, start + window);
      const volume = piece.reduce((sum, value) => sum + value * value, 0) / piece.length;
      if (volume < quietest.volume) {
        quietest = { time: timestamp + (start + piece.length / 2) / sampleRate, volume };
      }
    }
  }
  return quietest.time;
}
