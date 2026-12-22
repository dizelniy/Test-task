import { memo, useMemo } from "react";
import { splitByQuotes, type Range } from "@/lib/quotes";
import { findSpeakers, SPEAKER_AT_LINE_START } from "@/lib/speakers";
import { useCalmWater, useShoreClip } from "@/lib/use-sea";
import { Speakers } from "./Speakers";
import styles from "./TranscriptView.module.css";
import ui from "./ui.module.css";

type Props = {
  text: string;
  quotes: (Range | null)[];
  activeTask: number | null;
  /** Модель ещё пишет ответ. */
  isLoading: boolean;
  onActivate: (task: number) => void;
  onEdit: (text: string) => void;
  onRename: (from: string, to: string) => void;
};

/** Разговор в режиме чтения: фразы, из которых взяты задачи, выделены. */
export const TranscriptView = memo(function TranscriptView(props: Props) {
  const { text, quotes, activeTask, isLoading, onActivate, onEdit, onRename } = props;
  const talk = useShoreClip<HTMLElement>("sea");
  useCalmWater(() => talk.current!.getBoundingClientRect());
  const segments = splitByQuotes(text, quotes);
  const speakers = useMemo(() => findSpeakers(text), [text]);

  return (
    <section ref={talk} className={styles.talk} aria-label="Расшифровка встречи">
      <div className={styles.bar}>
        <h2 className={styles.heading}>Разговор</h2>
        {!isLoading && (
          <button type="button" className={ui.link} onClick={() => onEdit(text)}>
            Изменить текст
          </button>
        )}
      </div>

      {!isLoading && speakers.length > 1 && <Speakers speakers={speakers} onRename={onRename} />}

      <div id="transcript-scroll" className={styles.text} tabIndex={0}>
        {segments.map((segment, i) => {
          if (segment.tasks.length === 0) return <Speech key={i} text={segment.text} />;

          // Одну фразу могут делить несколько задач, поэтому якорей бывает несколько.
          const starts = segment.tasks.filter((task) => !segments[i - 1]?.tasks.includes(task));

          return (
            <mark
              key={i}
              className={styles.quote}
              data-active={activeTask !== null && segment.tasks.includes(activeTask)}
              onMouseEnter={() => onActivate(segment.tasks[0])}
            >
              {starts.map((task) => (
                <span key={task} id={`quote-${task}`} />
              ))}
              {segment.text}
            </mark>
          );
        })}
      </div>

      {!isLoading && (
        <button
          type="button"
          className={`${ui.quiet} ${styles.back}`}
          onClick={() => {
            const task = document.getElementById(`task-quote-${activeTask}`);
            if (task) task.scrollIntoView({ block: "center" });
            else scrollTo({ top: 0 });
          }}
        >
          К задачам
        </button>
      )}
    </section>
  );
});

/** Имена говорящих выделяем: так проще найти, кто что сказал. */
function Speech({ text }: { text: string }) {
  return text.split(SPEAKER_AT_LINE_START).map((part, i) =>
    i % 2 === 1 ? (
      <b key={i} className={styles.speaker}>
        {part}
      </b>
    ) : (
      part
    ),
  );
}
