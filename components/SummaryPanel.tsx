import { useEffect, useRef, useState } from "react";
import { countWords, summaryToText, withNoun } from "@/lib/format";
import type { Range } from "@/lib/quotes";
import type { MeetingSummary } from "@/lib/schema";
import styles from "./SummaryPanel.module.css";

type Props = {
  transcript: string;
  result: MeetingSummary | null;
  quotes: (Range | null)[];
  activeTask: number | null;
  onHighlight: (task: number) => void;
  onShowQuote: (task: number) => void;
  onCancel: () => void;
};

export function SummaryPanel({ result, onCancel, ...props }: Props) {
  if (!result) {
    return (
      <section className={styles.panel} aria-label="Итоги встречи">
        <div role="status">
          <p className={styles.loadingTitle}>Убираем воду</p>
          <p className={styles.loadingText}>
            Ищем договорённости и задачи. Длинные встречи обрабатываются дольше.
          </p>
        </div>
        <div className={styles.progress} aria-hidden="true" />
        <button type="button" className={styles.link} onClick={onCancel}>
          Отменить
        </button>
      </section>
    );
  }

  return <Result result={result} {...props} />;
}

function Result({
  transcript,
  result,
  quotes,
  activeTask,
  onHighlight,
  onShowQuote,
}: Omit<Props, "result" | "onCancel"> & { result: MeetingSummary }) {
  const heading = useRef<HTMLHeadingElement>(null);

  // Переводим фокус к результату, чтобы программа чтения с экрана сразу его озвучила.
  useEffect(() => heading.current?.focus(), []);

  const text = summaryToText(result);
  const wordsBefore = countWords(transcript);
  const wordsAfter = countWords(text);

  return (
    <section className={styles.panel} aria-label="Итоги встречи">
      <div className={styles.block}>
        <div className={styles.bar}>
          <h2 ref={heading} tabIndex={-1} className={styles.heading}>
            Резюме встречи
          </h2>
          <CopyButton text={text} />
        </div>
        <p className={styles.summary}>{result.summary}</p>
      </div>

      <div className={styles.block}>
        <h2 className={styles.heading}>Задачи</h2>
        {result.tasks.length === 0 ? (
          <p className={styles.empty}>На встрече не обсуждали задачи.</p>
        ) : (
          <ol className={styles.tasks}>
            {result.tasks.map((task, i) => (
              <li
                key={i}
                className={styles.task}
                data-active={activeTask === i}
                onMouseEnter={() => onHighlight(i)}
              >
                <span className={styles.number} data-found={Boolean(quotes[i])} aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <p className={styles.taskTitle}>{task.title}</p>
                  {(task.assignee || task.deadline) && (
                    <p className={styles.meta}>
                      {task.assignee && (
                        <span>
                          Отвечает: <b>{task.assignee}</b>
                        </span>
                      )}
                      {task.deadline && (
                        <span>
                          Срок: <b>{task.deadline}</b>
                        </span>
                      )}
                    </p>
                  )}
                  {quotes[i] ? (
                    <button type="button" className={styles.source} onClick={() => onShowQuote(i)}>
                      Показать в тексте
                    </button>
                  ) : (
                    <p className={styles.warning}>
                      Не нашли точной фразы в тексте. Проверьте эту задачу.
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>

      {wordsAfter < wordsBefore && (
        <p className={styles.count}>
          Было {withNoun(wordsBefore, ["слово", "слова", "слов"])}, осталось {wordsAfter}.
        </p>
      )}
    </section>
  );
}

function CopyButton({ text }: { text: string }) {
  const [label, setLabel] = useState("Скопировать");

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setLabel("Скопировано");
    } catch {
      setLabel("Не удалось скопировать");
    }
    setTimeout(() => setLabel("Скопировать"), 2000);
  }

  return (
    <button type="button" className={styles.link} onClick={copy} aria-live="polite">
      {label}
    </button>
  );
}
