"use client";

import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { requestSummary, requestTranscript } from "@/lib/api";
import { findFillers, type Filler } from "@/lib/fillers";
import { withNoun } from "@/lib/format";
import { closeMeeting, openMeeting, useOpenMeetingId } from "@/lib/location";
import { findQuote } from "@/lib/quotes";
import {
  changeTasks,
  createMeeting,
  saveDraft,
  saveMeeting,
  useDraft,
  useMeetings,
  type Meeting,
} from "@/lib/storage";
import { waterShare } from "@/lib/tasks";
import { water } from "@/lib/water";
import { FloatingTitle } from "./FloatingTitle";
import { History } from "./History";
import { LoadingPanel } from "./LoadingPanel";
import { Puddle } from "./Puddle";
import { Residue } from "./Residue";
import { SummaryPanel } from "./SummaryPanel";
import { TranscriptForm } from "./TranscriptForm";
import { TranscriptView } from "./TranscriptView";
import { WaterCanvas } from "./WaterCanvas";
import { WordTank } from "./WordTank";
import styles from "./MeetingApp.module.css";
import ui from "./ui.module.css";

/** Встреча, которую обрабатываем прямо сейчас. */
type Work = {
  transcript: string;
  /** Расшифровка записи: какая часть и сколько всего. */
  listening: { part: number; total: number } | null;
  /** То, что модель успела написать. */
  draft: Meeting | null;
};

type Problem = {
  message: string;
  /** Запрос уже был и не удался: кнопка предлагает повторить его. */
  canRetry: boolean;
};

const EMPTY_MESSAGE = "Вставьте текст встречи: сейчас поле пустое.";

/** Расшифровка такой длины заливает название почти целиком. */
const FULL_LENGTH = 30_000;

export function MeetingApp({ canTranscribe }: { canTranscribe: boolean }) {
  // Текст хранится отдельно от запроса, поэтому его не стирают ни ошибка, ни перезагрузка.
  const draft = useDraft();
  const meetings = useMeetings();
  const openId = useOpenMeetingId();
  const [recording, setRecording] = useState<File | null>(null);
  const [work, setWork] = useState<Work | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [activeTask, setActiveTask] = useState<number | null>(null);
  const request = useRef<AbortController | null>(null);

  // Пока модель пишет, показываем черновик её ответа, потом — сохранённую встречу.
  const meeting = work ? work.draft : (meetings.find(({ id }) => id === openId) ?? null);
  const transcript = work?.transcript ?? meeting?.transcript ?? draft;
  const isWaiting = work !== null && work.draft === null;
  const quotes = useQuotes(transcript, meeting);

  useDrainingWater(isWaiting, work?.listening ?? null);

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
    setActiveTask(null);
    scrollTo({ top: 0 });

    try {
      if (recording) {
        const notes = text;
        const show = (spoken: string, listening: Work["listening"]) => {
          text = [notes, spoken].filter(Boolean).join("\n\n");
          setWork({ transcript: text, listening, draft: null });
        };

        show("", { part: 0, total: 0 });
        const spoken = await requestTranscript(recording, signal, ({ part, total, text }) =>
          show(text, { part, total }),
        );
        show(spoken, null);
        // Теперь у нас есть текст: если дальше что-то сломается, слушать запись заново не придётся.
        saveDraft(text);
        setRecording(null);
      }

      setWork({ transcript: text, listening: null, draft: null });
      const result = await requestSummary(text, signal, (partial) =>
        setWork({ transcript: text, listening: null, draft: createMeeting(id, text, partial) }),
      );

      saveMeeting(createMeeting(id, text, result));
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
      <WaterCanvas />

      {!work && !meeting && (
        <StartScreen
          draft={draft}
          meetings={meetings}
          onOpen={(id) => {
            setActiveTask(null);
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

      {(work || meeting) && (
        <main className={styles.page}>
          <header className={styles.header}>
            <h1 className={styles.logo}>Сухой остаток</h1>
            {!work && (
              <button type="button" className={ui.primary} onClick={closeMeeting}>
                Новая встреча
              </button>
            )}
          </header>

          <div className={styles.columns} data-waiting={isWaiting}>
            {meeting ? (
              <SummaryPanel
                key={meeting.id}
                meeting={meeting}
                quotes={quotes}
                activeTask={activeTask}
                isStreaming={work !== null}
                onActivate={setActiveTask}
                onChange={(change) => changeTasks(meeting.id, change)}
              />
            ) : (
              <LoadingPanel listening={work!.listening} onCancel={cancel} />
            )}
            <TranscriptView
              text={transcript}
              quotes={quotes}
              activeTask={activeTask}
              isLoading={work !== null}
              onActivate={setActiveTask}
              onEdit={editTranscript}
            />
          </div>

          {meeting && <MeetingPuddle meeting={meeting} />}
        </main>
      )}
    </>
  );
}

type StartScreenProps = {
  draft: string;
  meetings: Meeting[];
  onOpen: (id: number) => void;
  children: React.ReactNode;
};

/** Первый экран: название на воде, слова-паразиты в ней и лист для текста. */
function StartScreen({ draft, meetings, onOpen, children }: StartScreenProps) {
  // Пересчёт длинного текста не должен задерживать набор.
  const deferredDraft = useDeferredValue(draft);
  const fillers = useMemo(() => findFillers(deferredDraft), [deferredDraft]);
  const hasWater = fillers.length > 0 && fillers[0].count > 1;

  return (
    <main className={styles.start}>
      <FloatingTitle fullness={Math.min(1, Math.sqrt(draft.length / FULL_LENGTH))} />
      <div className={styles.aside}>
        <p className={styles.lead}>
          {hasWater
            ? `Нашли воду: ${fillers.slice(0, 2).map(describeFiller).join(", ")}. Останутся только договорённости и\u00a0задачи.`
            : "Вставьте текст встречи. Вода уйдёт, договорённости и\u00a0задачи останутся."}
        </p>
        <WordTank fillers={fillers} />
        {meetings.length > 0 && <History meetings={meetings} onOpen={({ id }) => onOpen(id)} />}
        {meetings.length === 0 && !draft && <Residue />}
        <p className={styles.privacy}>
          Текст читает модель Anthropic. История встреч хранится только в&nbsp;этом браузере.
        </p>
      </div>
      {children}
    </main>
  );
}

function describeFiller({ text, count }: Filler) {
  return `«${text}» ${withNoun(count, ["раз", "раза", "раз"])}`;
}

function MeetingPuddle({ meeting }: { meeting: Meeting }) {
  const { transcript } = meeting;
  const filler = useMemo(() => findFillers(transcript)[0], [transcript]);
  return (
    <Puddle
      {...waterShare(transcript, meeting)}
      filler={filler?.count > 1 ? filler : undefined}
    />
  );
}

/** Ищет фразу для каждой задачи. Правка ответственного или галочка поиск не запускают. */
function useQuotes(transcript: string, meeting: Meeting | null) {
  const key = JSON.stringify(meeting?.tasks.map((task) => task.quote) ?? []);
  return useMemo(
    () => (JSON.parse(key) as string[]).map((quote) => findQuote(transcript, quote)),
    [key, transcript],
  );
}

/**
 * Вода заливает экран, а потом уходит: сначала быстро, дальше всё медленнее.
 * До дна она сама не дойдёт, ведь мы не знаем, когда ответит модель.
 */
function useDrainingWater(isWaiting: boolean, listening: Work["listening"]) {
  useEffect(() => {
    water.bubbling = isWaiting;
    if (!isWaiting) return;
    water.moveTo(innerHeight * 0.13, 0.16);
    const timer = setTimeout(() => water.moveTo(innerHeight * 0.9, 13), 700);
    return () => clearTimeout(timer);
  }, [isWaiting]);

  // У записи известно, сколько частей готово, поэтому уровень воды работает как шкала.
  const share = listening && listening.total > 1 ? (listening.part - 1) / listening.total : null;
  useEffect(() => {
    if (share === null) return;
    const timer = setTimeout(() => water.moveTo(innerHeight * (0.2 + share * 0.6), 2), 800);
    return () => clearTimeout(timer);
  }, [share]);
}

function editTranscript(text: string) {
  saveDraft(text);
  closeMeeting();
}
