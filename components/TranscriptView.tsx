import { splitByQuotes, type Range } from "@/lib/quotes";
import styles from "./TranscriptView.module.css";

type Props = {
  text: string;
  quotes: (Range | null)[];
  activeTask: number | null;
  isLoading: boolean;
  onEdit: () => void;
};

/** Расшифровка в режиме чтения: фразы, из которых взяты задачи, выделены маркером. */
export function TranscriptView({ text, quotes, activeTask, isLoading, onEdit }: Props) {
  const segments = splitByQuotes(text, quotes);

  return (
    <section className={styles.sheet} aria-label="Расшифровка встречи">
      <div className={styles.bar}>
        <h2 className={styles.heading}>Расшифровка</h2>
        {!isLoading && (
          <button type="button" className={styles.edit} onClick={onEdit}>
            Изменить текст
          </button>
        )}
      </div>

      <div className={styles.text} data-loading={isLoading} tabIndex={0}>
        {segments.map((segment, i) => {
          if (segment.tasks.length === 0) return segment.text;

          // Якорь и номер нужны один раз: в начале и в конце цитаты соответственно.
          const starts = segment.tasks.filter((task) => !segments[i - 1]?.tasks.includes(task));
          const ends = segment.tasks.filter((task) => !segments[i + 1]?.tasks.includes(task));

          return (
            <mark
              key={i}
              className={styles.quote}
              data-active={activeTask !== null && segment.tasks.includes(activeTask)}
            >
              {starts.map((task) => (
                <span key={task} id={`quote-${task}`} />
              ))}
              {segment.text}
              {ends.map((task) => (
                <sup key={task} className={styles.number}>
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
