import { memo, useMemo } from "react";
import { splitByQuotes, type Range } from "@/lib/quotes";
import { findSpeakers, SPEAKER_AT_LINE_START } from "@/lib/speakers";
import { Speakers } from "./Speakers";
import styles from "./TranscriptView.module.css";
import ui from "./ui.module.css";

type Props = {
  text: string;
  quotes: (Range | null)[];
  activeTask: number | null;
  /** Модель читает текст или пишет ответ. */
  isLoading: boolean;
  onActivate: (task: number) => void;
  onEdit: (text: string) => void;
  onRename: (from: string, to: string) => void;
};

/** Расшифровка в режиме чтения: фразы, из которых взяты задачи, выделены маркером. */
export const TranscriptView = memo(function TranscriptView(props: Props) {
  const { text, quotes, activeTask, isLoading, onActivate, onEdit, onRename } = props;
  const segments = splitByQuotes(text, quotes);
  const hasQuotes = quotes.some(Boolean);
  const speakers = useMemo(() => findSpeakers(text), [text]);

  return (
    <section data-dry className={styles.sheet} aria-label="Расшифровка встречи">
      <div className={styles.bar}>
        <h2 className={styles.heading}>Расшифровка</h2>
        {!isLoading && (
          <button type="button" className={ui.link} onClick={() => onEdit(text)}>
            Изменить текст
          </button>
        )}
      </div>

      {!isLoading && speakers.length > 1 && <Speakers speakers={speakers} onRename={onRename} />}

      <div
        id="transcript-scroll"
        className={styles.text}
        data-reading={isLoading && !hasQuotes}
        data-dry-text={hasQuotes || !isLoading}
        tabIndex={0}
      >
        {!text && <p>Здесь появится текст записи.</p>}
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
