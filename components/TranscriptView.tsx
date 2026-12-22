import { splitByQuotes, type Range, type Segment } from "@/lib/quotes";
import styles from "./TranscriptView.module.css";
import ui from "./ui.module.css";

/** Сколько знаков испаряется. Дальше первых экранов этого не видно, а тысячи анимаций тормозят. */
const EVAPORATING_LENGTH = 3000;

type Props = {
  text: string;
  quotes: (Range | null)[];
  activeTask: number | null;
  isLoading: boolean;
  /** Показать, как лишние слова испаряются. */
  isFresh: boolean;
  onEdit: () => void;
};

/** Расшифровка в режиме чтения: фразы, из которых взяты задачи, выделены маркером. */
export function TranscriptView({ text, quotes, activeTask, isLoading, isFresh, onEdit }: Props) {
  const segments = splitByQuotes(text, quotes);
  const isEvaporating = isFresh && !isLoading;

  return (
    <section data-dry className={styles.sheet} aria-label="Расшифровка встречи">
      <div className={styles.bar}>
        <h2 className={styles.heading}>Расшифровка</h2>
        {!isLoading && (
          <button type="button" className={ui.link} onClick={onEdit}>
            Изменить текст
          </button>
        )}
      </div>

      <div id="transcript-scroll" className={styles.text} data-loading={isLoading} tabIndex={0}>
        {segments.map((segment, i) => {
          if (segment.tasks.length === 0) {
            return isEvaporating ? <Evaporating key={i} {...segment} /> : segment.text;
          }

          // Якорь нужен в начале цитаты, номер задачи — в конце.
          const starts = segment.tasks.filter((task) => !segments[i - 1]?.tasks.includes(task));
          const ends = segment.tasks.filter((task) => !segments[i + 1]?.tasks.includes(task));

          return (
            <mark
              key={i}
              className={styles.quote}
              data-fresh={isFresh}
              data-active={activeTask !== null && segment.tasks.includes(activeTask)}
              style={{ "--order": segment.tasks[0] } as React.CSSProperties}
            >
              {starts.map((task) => (
                <span key={task} id={`quote-${task}`} />
              ))}
              {segment.text}
              {ends.map((task) => (
                <sup key={task} id={`quote-number-${task}`} className={styles.number}>
                  {task + 1}
                </sup>
              ))}
            </mark>
          );
        })}
      </div>
    </section>
  );
}

function Evaporating({ text, start }: Pick<Segment, "text" | "start">) {
  const length = Math.max(0, EVAPORATING_LENGTH - start);
  const parts = text.slice(0, length).split(/(\s+)/);

  return (
    <>
      {parts.map((part, i) =>
        part.trim() ? (
          <span
            key={i}
            className={styles.word}
            // Слова исчезают вразнобой, но в целом сверху вниз.
            style={{ animationDelay: `${(start + i * 3) * 0.3 + ((i * 7919) % 500)}ms` }}
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
      {text.slice(length)}
    </>
  );
}
