import { useEffect, useState } from "react";
import { personToText, withNoun } from "@/lib/format";
import { withTransition } from "@/lib/motion";
import type { Range } from "@/lib/quotes";
import type { Task } from "@/lib/storage";
import { groupByAssignee } from "@/lib/tasks";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import { TaskEditor } from "./TaskEditor";
import { TaskItem } from "./TaskItem";
import styles from "./TaskList.module.css";
import ui from "./ui.module.css";

type Props = {
  tasks: Task[];
  quotes: (Range | null)[];
  activeTask: number | null;
  isStreaming: boolean;
  onActivate: (index: number) => void;
  /** Меняет список задач этой встречи. */
  onChange: (change: (tasks: Task[]) => Task[]) => void;
};

export function TaskList({ tasks, quotes, activeTask, isStreaming, onActivate, onChange }: Props) {
  const [view, setView] = useState<"order" | "people">("order");
  const [isAdding, setIsAdding] = useState(false);
  const [removed, setRemoved] = useState<{ task: Task; index: number } | null>(null);

  // Удалённую задачу можно вернуть, пока не исчезла подсказка.
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), 8000);
    return () => clearTimeout(timer);
  }, [removed]);

  const hasPeople = tasks.length > 1 && tasks.some((task) => task.assignee);
  const doneCount = tasks.filter((task) => task.isDone).length;

  function renderTasks(indexes: number[]) {
    return (
      <ol className={styles.tasks}>
        {indexes.map((i) => (
          <TaskItem
            key={tasks[i].id}
            index={i}
            task={tasks[i]}
            isActive={activeTask === i}
            hasQuote={Boolean(quotes[i])}
            showAssignee={view === "order"}
            isStreaming={isStreaming}
            onHover={() => {
              onActivate(i);
              if (isBesideTranscript()) scrollTranscriptTo(i);
            }}
            onShowQuote={() => {
              onActivate(i);
              if (isBesideTranscript()) scrollTranscriptTo(i);
              else document.getElementById(`quote-${i}`)?.scrollIntoView({ block: "center" });
            }}
            onChange={(change) =>
              onChange((all) => all.map((task, k) => (k === i ? { ...task, ...change } : task)))
            }
            onRemove={() => {
              setRemoved({ task: tasks[i], index: i });
              onChange((all) => all.filter((_, k) => k !== i));
            }}
          />
        ))}
      </ol>
    );
  }

  return (
    <section className={styles.section} aria-labelledby="tasks-heading">
      <div className={styles.bar}>
        <h2 id="tasks-heading" className={styles.heading}>
          Задачи
        </h2>
        {doneCount > 0 && (
          <p className={styles.progress}>
            Готово {doneCount} из {tasks.length}
          </p>
        )}
        {hasPeople && !isStreaming && (
          <fieldset className={styles.switch}>
            <legend className="visually-hidden">Как показать задачи</legend>
            {(["order", "people"] as const).map((option) => (
              <label key={option} className={styles.option}>
                <input
                  type="radio"
                  name="view"
                  className="visually-hidden"
                  checked={view === option}
                  onChange={() => withTransition(() => setView(option))}
                />
                {option === "order" ? "По порядку" : "По людям"}
              </label>
            ))}
          </fieldset>
        )}
      </div>

      {tasks.length === 0 &&
        (isStreaming ? (
          <p className={styles.waiting}>Ищем задачи…</p>
        ) : (
          <p className={styles.empty}>На встрече не обсуждали задачи.</p>
        ))}

      {view === "order" || !hasPeople
        ? tasks.length > 0 && renderTasks(tasks.map((_, i) => i))
        : groupByAssignee(tasks).map((group) => (
            <section key={group.assignee} className={styles.person}>
              <div className={styles.bar}>
                <h3 className={styles.name}>{group.assignee ?? "Ответственного не назвали"}</h3>
                <p className={styles.progress}>
                  {withNoun(group.tasks.length, ["задача", "задачи", "задач"])}
                </p>
                {group.assignee && (
                  <CopyButton
                    text={personToText(group.assignee, group.tasks.map((i) => tasks[i]))}
                    className={`${ui.quiet} ${styles.copy}`}
                  />
                )}
              </div>
              {renderTasks(group.tasks)}
            </section>
          ))}

      {!isStreaming &&
        (isAdding ? (
          <div className={styles.editor}>
            <TaskEditor
              onSave={(task) => {
                onChange((all) => [
                  ...all,
                  { ...task, id: Math.max(-1, ...all.map(({ id }) => id)) + 1, isDone: false },
                ]);
                setIsAdding(false);
              }}
              onCancel={() => setIsAdding(false)}
            />
          </div>
        ) : (
          <button type="button" className={`${ui.quiet} ${styles.add}`} onClick={() => setIsAdding(true)}>
            <Icon name="plus" /> Добавить задачу
          </button>
        ))}

      {removed && (
        <div className={styles.toast} role="status">
          Задача удалена
          <button
            type="button"
            className={ui.link}
            onClick={() => {
              onChange((all) => all.toSpliced(removed.index, 0, removed.task));
              setRemoved(null);
            }}
          >
            Вернуть
          </button>
        </div>
      )}
    </section>
  );
}

/** На широком экране расшифровка лежит рядом, на узком — под задачами. */
function isBesideTranscript() {
  return matchMedia("(min-width: 60rem)").matches;
}

/** Прокручивает только расшифровку, сама страница остаётся на месте. */
function scrollTranscriptTo(index: number) {
  const transcript = document.getElementById("transcript-scroll");
  const quote = document.getElementById(`quote-${index}`);
  if (!transcript || !quote) return;

  const offset = quote.getBoundingClientRect().top - transcript.getBoundingClientRect().top;
  transcript.scrollBy({ top: offset - transcript.clientHeight * 0.4 });
}
