"use client";

import { useRef, useState } from "react";
import { requestSummary } from "@/lib/api";
import { closeMeeting, openMeeting, useOpenMeetingId } from "@/lib/location";
import { nameSpeakers } from "@/lib/speakers";
import { transcribe, type SpeechStage } from "@/lib/speech";
import {
  createMeeting,
  saveDraft,
  saveMeeting,
  useDraft,
  useMeetings,
  type Meeting,
} from "@/lib/storage";
import { LoadingPanel } from "./LoadingPanel";
import { ResultScreen } from "./ResultScreen";
import { SeaCanvas } from "./SeaCanvas";
import { StartScreen } from "./StartScreen";
import { TranscriptForm } from "./TranscriptForm";

/** Встреча, которую обрабатываем прямо сейчас. */
type Work = {
  transcript: string;
  /** Что происходит с записью. null — модель уже читает текст. */
  stage: SpeechStage | null;
  /** То, что модель успела написать. */
  draft: Meeting | null;
};

type Problem = {
  message: string;
  /** Запрос уже был и не удался: кнопка предлагает повторить его. */
  canRetry: boolean;
};

const EMPTY_MESSAGE = "Вставьте текст встречи: сейчас поле пустое.";

/** Столько первый экран остаётся на месте, пока его смывает волна. */
const WASH_TIME = 700;

export function MeetingApp({ canTranscribe }: { canTranscribe: boolean }) {
  // Текст хранится отдельно от запроса, поэтому его не стирают ни ошибка, ни перезагрузка.
  const draft = useDraft();
  const meetings = useMeetings();
  const openId = useOpenMeetingId();
  const [recording, setRecording] = useState<File | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [isWashing, setIsWashing] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const request = useRef<AbortController | null>(null);

  // Пока модель пишет, показываем черновик её ответа, потом — сохранённую встречу.
  const meeting = work ? work.draft : (meetings.find(({ id }) => id === openId) ?? null);

  async function submit() {
    if (!draft.trim() && !recording) {
      setProblem({ message: EMPTY_MESSAGE, canRetry: false });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    request.current = controller;
    const id = Date.now();
    let text = draft.trim();

    setProblem(null);
    setIsWashing(true);
    setTimeout(() => setIsWashing(false), WASH_TIME);
    scrollTo({ top: 0 });

    try {
      if (recording) {
        const spoken = await transcribe(recording, signal, (stage) =>
          setWork({ transcript: text, stage, draft: null }),
        );
        text = [text, spoken].filter(Boolean).join("\n\n");
        // Теперь у нас есть текст: если дальше что-то сломается, слушать запись заново не придётся.
        saveDraft(text);
        setRecording(null);
      }

      setWork({ transcript: text, stage: null, draft: null });
      const result = await requestSummary(text, signal, (partial) =>
        setWork({ transcript: text, stage: null, draft: createMeeting(id, text, partial) }),
      );

      saveMeeting(nameSpeakers(createMeeting(id, text, result), result.speakers));
      saveDraft("");
      openMeeting(id);
      setWork(null);
    } catch (error) {
      if (signal.aborted) return;
      setProblem({ message: (error as Error).message, canRetry: true });
      setWork(null);
    }
  }

  function cancel() {
    request.current?.abort();
    setWork(null);
  }

  return (
    <>
      <SeaCanvas />

      {!meeting && (!work || isWashing) && (
        <StartScreen
          draft={draft}
          meetings={meetings}
          isLeaving={work !== null}
          onOpen={(id) => {
            scrollTo({ top: 0 });
            openMeeting(id);
          }}
        >
          <TranscriptForm
            value={draft}
            recording={recording}
            canTranscribe={canTranscribe}
            error={problem?.message}
            canRetry={Boolean(problem?.canRetry)}
            onChange={(text) => {
              saveDraft(text);
              setProblem(null);
            }}
            onRecording={(file) => {
              setRecording(file);
              setProblem(null);
            }}
            onError={(message) => setProblem({ message, canRetry: false })}
            onSubmit={submit}
          />
        </StartScreen>
      )}

      {work && !work.draft && (
        <LoadingPanel transcript={work.transcript} stage={work.stage} onCancel={cancel} />
      )}

      {meeting && (
        <ResultScreen
          key={meeting.id}
          meeting={meeting}
          isStreaming={work !== null}
          onClose={closeMeeting}
          onEdit={(text) => {
            saveDraft(text);
            closeMeeting();
          }}
        />
      )}
    </>
  );
}
