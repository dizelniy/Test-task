"use client";

import { useMemo, useRef, useState } from "react";
import { requestSummary } from "@/lib/api";
import { findQuote } from "@/lib/quotes";
import type { MeetingSummary } from "@/lib/schema";
import { SummaryPanel } from "./SummaryPanel";
import { TranscriptForm } from "./TranscriptForm";
import { TranscriptView } from "./TranscriptView";
import styles from "./MeetingApp.module.css";

type State =
  | { status: "editing"; error?: string }
  | { status: "loading" }
  | { status: "done"; result: MeetingSummary };

export function MeetingApp() {
  // Текст живёт отдельно от состояния запроса, поэтому ошибка не может его стереть.
  const [transcript, setTranscript] = useState("");
  const [state, setState] = useState<State>({ status: "editing" });
  const [activeTask, setActiveTask] = useState<number | null>(null);
  const request = useRef<AbortController | null>(null);

  const result = state.status === "done" ? state.result : null;
  const quotes = useMemo(
    () => result?.tasks.map((task) => findQuote(transcript, task.quote)) ?? [],
    [result, transcript],
  );

  async function submit() {
    if (!transcript.trim()) {
      setState({ status: "editing", error: "Вставьте текст встречи: сейчас поле пустое." });
      return;
    }

    const controller = new AbortController();
    request.current = controller;
    setActiveTask(null);
    setState({ status: "loading" });

    try {
      const summary = await requestSummary(transcript, controller.signal);
      if (!controller.signal.aborted) setState({ status: "done", result: summary });
    } catch (error) {
      if (!controller.signal.aborted) {
        setState({ status: "editing", error: (error as Error).message });
      }
    }
  }

  function edit() {
    request.current?.abort();
    setState({ status: "editing" });
  }

  function startOver() {
    setTranscript("");
    edit();
  }

  function showQuote(task: number) {
    setActiveTask(task);
    document.getElementById(`quote-${task}`)?.scrollIntoView({ block: "center" });
  }

  return (
    <main className={styles.page} data-status={state.status}>
      <header className={styles.header}>
        <h1 className={styles.title}>Сухой остаток</h1>
        {state.status === "editing" && (
          <p className={styles.lead}>
            Вставьте расшифровку встречи. Останется главное: <mark>о&nbsp;чём договорились</mark>{" "}
            и&nbsp;<mark>кто за что отвечает</mark>.
          </p>
        )}
        {state.status === "done" && (
          <button type="button" className={styles.startOver} onClick={startOver}>
            Новая встреча
          </button>
        )}
      </header>

      <div className={styles.workspace}>
        {state.status === "editing" ? (
          <TranscriptForm
            value={transcript}
            error={state.error}
            onChange={(value) => {
              setTranscript(value);
              setState({ status: "editing" });
            }}
            onSubmit={submit}
          />
        ) : (
          <>
            <TranscriptView
              text={transcript}
              quotes={quotes}
              activeTask={activeTask}
              isLoading={state.status === "loading"}
              onEdit={edit}
            />
            <SummaryPanel
              transcript={transcript}
              result={result}
              quotes={quotes}
              activeTask={activeTask}
              onHighlight={setActiveTask}
              onShowQuote={showQuote}
              onCancel={edit}
            />
          </>
        )}
      </div>
    </main>
  );
}
