import { useEffect, useRef, useState } from "react";
import { withNoun } from "@/lib/format";
import type { Range } from "@/lib/quotes";
import type { Meeting, Task } from "@/lib/storage";
import { QuoteThread } from "./QuoteThread";
import { ResultActions } from "./ResultActions";
import { isRealMove } from "./TaskItem";
import { TaskList } from "./TaskList";
import styles from "./SummaryPanel.module.css";

type Props = {
  meeting: Meeting;
  quotes: (Range | null)[];
  activeTask: number | null;
  /** Модель ещё пишет ответ. */
  isStreaming: boolean;
  onActivate: (index: number) => void;
  onChange: (change: (tasks: Task[]) => Task[]) => void;
};

export function SummaryPanel(props: Props) {
  const { meeting, quotes, activeTask, isStreaming, onActivate, onChange } = props;
  const [isThreadVisible, setIsThreadVisible] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // Переводим фокус к результату, чтобы программа чтения с экрана сразу его озвучила.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <section
      className={styles.panel}
      aria-label="Итоги встречи"
      aria-busy={isStreaming}
      onPointerMove={(event) => {
        const isOnTask = (event.target as Element).closest("li[data-active]");
        if (isRealMove(event)) setIsThreadVisible(Boolean(isOnTask));
      }}
      onPointerLeave={() => setIsThreadVisible(false)}
    >
      <p role="status" className="visually-hidden">
        {!isStreaming &&
          `Итоги готовы. ${withNoun(meeting.tasks.length, ["задача", "задачи", "задач"])}.`}
      </p>

      <div className={styles.block}>
        <h2 ref={heading} tabIndex={-1} className={styles.heading}>
          Резюме встречи
        </h2>
        <p className={styles.summary} data-streaming={isStreaming && meeting.tasks.length === 0}>
          {meeting.summary}
        </p>
        {!isStreaming && <ResultActions meeting={meeting} />}
      </div>

      <TaskList
        tasks={meeting.tasks}
        quotes={quotes}
        activeTask={activeTask}
        isStreaming={isStreaming}
        onActivate={onActivate}
        onChange={onChange}
      />

      {isThreadVisible && activeTask !== null && quotes[activeTask] && (
        <QuoteThread key={activeTask} task={activeTask} />
      )}
    </section>
  );
}
