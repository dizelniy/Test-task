"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { requestSummary } from "@/lib/api";
import { closeMeeting, openMeeting, useOpenMeetingId } from "@/lib/location";
import { findQuote } from "@/lib/quotes";
import { addMeeting, saveDraft, toggleTask, useDraft, useMeetings } from "@/lib/storage";
import { waterShare } from "@/lib/tasks";
import { water } from "@/lib/water";
import { FloatingTitle } from "./FloatingTitle";
import { History } from "./History";
import { LoadingPanel } from "./LoadingPanel";
import { Puddle } from "./Puddle";
import { SummaryPanel } from "./SummaryPanel";
import { TranscriptForm } from "./TranscriptForm";
import { TranscriptView } from "./TranscriptView";
import { WaterCanvas } from "./WaterCanvas";
import styles from "./MeetingApp.module.css";
import ui from "./ui.module.css";

type Status = {
  isLoading: boolean;
  error?: string;
  /** Запрос уже был и не удался: кнопка предлагает повторить его. */
  canRetry?: boolean;
};

const IDLE: Status = { isLoading: false };

/** Расшифровка такой длины заливает название почти целиком. */
const FULL_LENGTH = 30_000;

export function MeetingApp() {
  // Текст хранится отдельно от запроса, поэтому его не стирают ни ошибка, ни перезагрузка.
  const draft = useDraft();
  const meetings = useMeetings();
  const openId = useOpenMeetingId();
  const [status, setStatus] = useState(IDLE);
  const [freshId, setFreshId] = useState<number | null>(null);
  const [activeTask, setActiveTask] = useState<number | null>(null);
  const request = useRef<AbortController | null>(null);

  const { isLoading } = status;
  const meeting = isLoading ? undefined : meetings.find(({ id }) => id === openId);
  const isFresh = meeting !== undefined && meeting.id === freshId;
  const transcript = meeting?.transcript ?? draft;
  const result = meeting?.result;

  const quotes = useMemo(
    () => result?.tasks.map((task) => findQuote(transcript, task.quote)) ?? [],
    [result, transcript],
  );

  useEffect(() => {
    water.bubbling = isLoading;
    if (!isLoading) return;

    // Вода заливает экран, а потом уходит: сначала быстро, дальше всё медленнее.
    // Она не дойдёт до дна сама, ведь мы не знаем, когда ответит модель.
    water.moveTo(innerHeight * 0.13, 0.16);
    const timer = setTimeout(() => water.moveTo(innerHeight * 0.9, 13), 700);
    return () => clearTimeout(timer);
  }, [isLoading]);

  async function submit() {
    if (!draft.trim()) {
      setStatus({ isLoading: false, error: "Вставьте текст встречи: сейчас поле пустое." });
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    scrollTo({ top: 0 });
    setStatus({ isLoading: true });

    try {
      const summary = await requestSummary(draft, controller.signal);
      if (controller.signal.aborted) return;
      const { id } = addMeeting(draft, summary);
      saveDraft("");
      setFreshId(id);
      show(id);
      setStatus(IDLE);
    } catch (error) {
      if (controller.signal.aborted) return;
      setStatus({ isLoading: false, error: (error as Error).message, canRetry: true });
    }
  }

  function cancel() {
    request.current?.abort();
    setStatus(IDLE);
  }

  function show(id: number) {
    setActiveTask(null);
    scrollTo({ top: 0 });
    openMeeting(id);
  }

  return (
    <>
      <WaterCanvas />

      {!isLoading && !meeting && (
        <main className={styles.form}>
          <FloatingTitle fullness={fullness(draft)} />
          <TranscriptForm
            value={draft}
            error={status.error}
            canRetry={Boolean(status.canRetry)}
            onChange={(text) => {
              saveDraft(text);
              if (status.error) setStatus(IDLE);
            }}
            onError={(error) => setStatus({ isLoading: false, error })}
            onSubmit={submit}
          />
          <div className={styles.aside}>
            <p className={styles.lead}>
              Вставьте расшифровку встречи. Уберём воду, оставим договорённости и&nbsp;задачи.
            </p>
            {meetings.length > 0 && (
              <History
                meetings={meetings}
                onOpen={({ id }) => {
                  setFreshId(null);
                  show(id);
                }}
              />
            )}
          </div>
        </main>
      )}

      {(isLoading || meeting) && (
        <main className={styles.page}>
          <header className={styles.header}>
            <h1 className={styles.logo}>Сухой остаток</h1>
            {meeting && (
              <button type="button" className={ui.link} onClick={closeMeeting}>
                Новая встреча
              </button>
            )}
          </header>

          <div
            className={styles.columns}
            data-result={meeting && (isFresh ? "fresh" : "opened")}
          >
            <TranscriptView
              key={meeting?.id}
              text={transcript}
              quotes={quotes}
              activeTask={activeTask}
              isLoading={isLoading}
              isFresh={isFresh}
              onEdit={() => {
                saveDraft(transcript);
                closeMeeting();
              }}
            />
            {meeting ? (
              <SummaryPanel
                key={meeting.id}
                result={meeting.result}
                quotes={quotes}
                done={meeting.done}
                activeTask={activeTask}
                isFresh={isFresh}
                onActivate={setActiveTask}
                onToggle={(task) => toggleTask(meeting.id, task)}
              />
            ) : (
              <LoadingPanel onCancel={cancel} />
            )}
          </div>

          {meeting && <Puddle {...waterShare(meeting.transcript, meeting.result)} />}
        </main>
      )}
    </>
  );
}

/** Корень, чтобы разница была заметна и на коротких текстах. */
function fullness(text: string) {
  return Math.min(1, Math.sqrt(text.length / FULL_LENGTH));
}
