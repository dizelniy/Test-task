const TEXT_FILES = [".txt", ".md", ".docx", ".vtt", ".srt"];
const RECORDINGS = [".mp3", ".m4a", ".wav", ".ogg", ".oga", ".opus", ".webm", ".mp4", ".mov", ".aac", ".flac"];
const MAX_TEXT_SIZE = 5 * 1024 * 1024;

export function acceptedFiles(canTranscribe: boolean) {
  return [...TEXT_FILES, ...(canTranscribe ? [...RECORDINGS, "audio/*", "video/*"] : [])].join(",");
}

export function isRecording(file: File) {
  return /^(audio|video)\//.test(file.type) || hasExtension(file, RECORDINGS);
}

/** Читает файл с расшифровкой. Текст ошибки можно показывать пользователю. */
export async function readTranscriptFile(file: File): Promise<string> {
  if (!hasExtension(file, TEXT_FILES)) {
    throw new Error(`Этот файл не подходит. Нужен текст или субтитры: ${TEXT_FILES.join(", ")}.`);
  }
  if (file.size > MAX_TEXT_SIZE) {
    throw new Error("Файл больше 5 МБ. Проверьте, что в нём расшифровка встречи.");
  }

  const buffer = await file.arrayBuffer();
  const source = hasExtension(file, [".docx"]) ? await readWord(buffer) : decode(buffer);
  const text = cleanTranscript(source);
  if (!text) throw new Error("В файле нет текста.");
  return text;
}

function hasExtension(file: File, extensions: string[]) {
  const name = file.name.toLowerCase();
  return extensions.some((extension) => name.endsWith(extension));
}

async function readWord(arrayBuffer: ArrayBuffer) {
  // Библиотека нужна редко, поэтому загружается вместе с первым файлом Word.
  const { default: mammoth } = await import("mammoth");
  try {
    const { value } = await mammoth.extractRawText({ arrayBuffer });
    // Между абзацами библиотека ставит по две пустые строки.
    return value.replace(/\n{3,}/g, "\n\n");
  } catch {
    throw new Error("Не получилось прочитать документ. Сохраните его в .docx заново или вставьте текст.");
  }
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
