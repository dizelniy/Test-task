import { useMemo, useRef, useState } from "react";
import { findQuote } from "@/lib/quotes";
import { sea } from "@/lib/sea";
import { changeTasks, nameSpeaker, type Meeting } from "@/lib/storage";
import { useShoreClip, useShoreline } from "@/lib/use-sea";
import { Icon } from "./Icon";
import { Leftover } from "./Leftover";
import { SummaryPanel } from "./SummaryPanel";
import { TranscriptView } from "./TranscriptView";
import styles from "./ResultScreen.module.css";
import ui from "./ui.module.css";

type Props = {
  meeting: Meeting;
  /** Модель ещё пишет ответ. */
  isStreaming: boolean;
  onClose: () => void;
  onEdit: (text: string) => void;
};

/** Вода отступила: итоги остались на песке, а разговор — в воде рядом с ними. */
export function ResultScreen({ meeting, isStreaming, onClose, onEdit }: Props) {
  const [activeTask, setActiveTask] = useState<number | null>(null);
  const quotes = useQuotes(meeting);
  const sand = useShoreClip<HTMLDivElement>("sand");
  const water = useRef<HTMLDivElement>(null);

  // Берег проходит между итогами и разговором, где бы они ни оказались на экране.
  useShoreline(() => {
    const itogi = sand.current!.getBoundingClientRect();
    const talk = water.current!.getBoundingClientRect();
    return sea.isWide ? itogi.right + (talk.left - itogi.right) * 0.38 : talk.top;
  }, 0.55);

  return (
    <main className={styles.page}>
      <div ref={sand} className={styles.sand}>
        <header className={styles.header}>
          <h1 className={styles.logo}>Сухой остаток</h1>
          {!isStreaming && (
            <button type="button" className={ui.quiet} onClick={onClose}>
              <Icon name="plus" /> Новая встреча
            </button>
          )}
        </header>
        <SummaryPanel
          meeting={meeting}
          quotes={quotes}
          activeTask={activeTask}
          isStreaming={isStreaming}
          onActivate={setActiveTask}
          onChange={(change) => changeTasks(meeting.id, change)}
        />
        {!isStreaming && <Leftover meeting={meeting} />}
      </div>

      <div ref={water} className={styles.water}>
        <TranscriptView
          text={meeting.transcript}
          quotes={quotes}
          activeTask={activeTask}
          isLoading={isStreaming}
          onActivate={setActiveTask}
          onEdit={onEdit}
          onRename={(from, to) => nameSpeaker(meeting.id, from, to)}
        />
      </div>
    </main>
  );
}

/** Ищет фразу для каждой задачи. Правка ответственного или галочка поиск не запускают. */
function useQuotes({ transcript, tasks }: Meeting) {
  const key = JSON.stringify(tasks.map((task) => task.quote));
  return useMemo(
    () => (JSON.parse(key) as string[]).map((quote) => findQuote(transcript, quote)),
    [key, transcript],
  );
}
