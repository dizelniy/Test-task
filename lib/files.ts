const EXTENSIONS = [".txt", ".md", ".vtt", ".srt"];
const MAX_FILE_SIZE = 5 * 1024 * 1024;

export const ACCEPTED_FILES = EXTENSIONS.join(",");

/** Читает файл с расшифровкой. Текст ошибки можно показывать пользователю. */
export async function readTranscriptFile(file: File): Promise<string> {
  const name = file.name.toLowerCase();
  if (!EXTENSIONS.some((extension) => name.endsWith(extension))) {
    throw new Error(`Этот файл не подходит. Нужен текст или субтитры: ${EXTENSIONS.join(", ")}.`);
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error("Файл больше 5 МБ. Проверьте, что это расшифровка, а не запись встречи.");
  }

  const text = cleanTranscript(decode(await file.arrayBuffer()));
  if (!text) throw new Error("В файле нет текста.");
  return text;
}

/** Старые русские файлы часто сохранены в windows-1251, а не в UTF-8. */
function decode(buffer: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1251").decode(buffer);
  }
}

const TIMECODE = /^(?:\d+:)?\d{1,2}:\d{2}[.,]\d{3}\s*-->/;

/** Превращает субтитры (.vtt, .srt) в обычный диалог. Другой текст не меняет. */
export function cleanTranscript(source: string): string {
  const text = source.replace(/\r\n?/g, "\n").trim();
  const lines = text.split("\n");
  if (!lines.some((line) => TIMECODE.test(line))) return text;

  const replies: { speaker: string | null; text: string }[] = [];

  lines.forEach((line, i) => {
    const isCueNumber = /^\S+$/.test(line) && TIMECODE.test(lines[i + 1] ?? "");
    if (!line.trim() || line.startsWith("WEBVTT") || isCueNumber || TIMECODE.test(line)) return;

    // В .vtt говорящий записан как <v Имя>, в остальных файлах — как «Имя: текст».
    const speaker = line.match(/<v(?:\.\S+)?\s+([^>]+)>/)?.[1].trim() ?? null;
    const words = line.replace(/<[^>]+>/g, "").trim();
    const previous = replies.at(-1);

    if (speaker && previous?.speaker === speaker) previous.text += ` ${words}`;
    else replies.push({ speaker, text: words });
  });

  return replies.map((reply) => (reply.speaker ? `${reply.speaker}: ` : "") + reply.text).join("\n");
}
