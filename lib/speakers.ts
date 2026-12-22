import type { RetrieveTranscriptResponse } from "@speechmatics/batch-client";
import type { MeetingAnswer, MeetingSummary } from "./schema";

export type Speaker = {
  name: string;
  /** Имени ещё нет, только метка: «Спикер 2». */
  isUnknown: boolean;
};

/** Реплика начинается с имени и двоеточия: «Аня: Макет за мной». */
export const SPEAKER_AT_LINE_START = /^(\p{Lu}[^\n:.!?]{0,40})(?=:\s)/gmu;

const LABEL = /^(Спикер|Говорящий|Участник|Speaker) \d+$/i;

/** Собирает из распознанных слов диалог: «Спикер 1: …», «Спикер 2: …». */
export function toDialogue(words: RetrieveTranscriptResponse["results"]): string {
  const replies: { speaker: string; text: string }[] = [];

  for (const { type, attaches_to, alternatives } of words) {
    const word = alternatives?.[0];
    if (!word) continue;

    const last = replies.at(-1);
    // UU — голос не узнали. Обычно это обрывок фразы того, кто говорил перед этим.
    const speaker = word.speaker && word.speaker !== "UU" ? word.speaker : (last?.speaker ?? "S1");
    const isGlued = type === "punctuation" && attaches_to !== "none";

    if (last && (isGlued || last.speaker === speaker)) {
      last.text += (isGlued ? "" : " ") + word.content;
    } else {
      replies.push({ speaker, text: word.content });
    }
  }

  // Говорил один человек: подписывать каждую строку незачем.
  if (new Set(replies.map((reply) => reply.speaker)).size < 2) {
    return replies.map((reply) => reply.text).join("\n");
  }
  return replies.map(({ speaker, text }) => `Спикер ${speaker.slice(1)}: ${text}`).join("\n");
}

/** Кто говорил на встрече. Случайное слово с двоеточием в начале строки за имя не принимаем. */
export function findSpeakers(transcript: string): Speaker[] {
  const lines = new Map<string, number>();
  for (const [, name] of transcript.matchAll(SPEAKER_AT_LINE_START)) {
    lines.set(name, (lines.get(name) ?? 0) + 1);
  }

  return [...lines]
    .map(([name, count]) => ({ name, count, isUnknown: LABEL.test(name) }))
    .filter(({ count, isUnknown }) => isUnknown || count > 1)
    .map(({ name, isUnknown }) => ({ name, isUnknown }));
}

type WithTranscript = MeetingSummary & { transcript: string };

/** Подставляет вместо меток имена, которые модель узнала из разговора. */
export function nameSpeakers<T extends WithTranscript>(meeting: T, names: MeetingAnswer["speakers"]): T {
  return names
    .filter(({ label, name }) => LABEL.test(label) && name.trim())
    .reduce((result, { label, name }) => renameSpeaker(result, label, name.trim()), meeting);
}

/** Меняет имя говорящего везде: в расшифровке, цитатах, резюме и у задач. */
export function renameSpeaker<T extends WithTranscript>(meeting: T, from: string, to: string): T {
  // «Спикер 1» не должен зацепить «Спикер 12».
  const name = new RegExp(`(?<![\\p{L}\\d])${escape(from)}(?![\\p{L}\\d])`, "gu");
  const atLineStart = new RegExp(`^${escape(from)}(?=:\\s)`, "gmu");
  // Настоящее имя могли упомянуть и в самой речи, её не трогаем. Метку вслух не произносят.
  const inText = LABEL.test(from) ? name : atLineStart;

  return {
    ...meeting,
    transcript: meeting.transcript.replace(atLineStart, () => to),
    summary: meeting.summary.replace(name, () => to),
    tasks: meeting.tasks.map((task) => ({
      ...task,
      title: task.title.replace(name, () => to),
      assignee: task.assignee?.replace(name, () => to) ?? null,
      quote: task.quote.replace(inText, () => to),
    })),
  };
}

function escape(text: string) {
  return text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&");
}
