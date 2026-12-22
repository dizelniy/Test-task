import type { MeetingTask } from "@/lib/schema";
import { water } from "@/lib/water";
import styles from "./TaskItem.module.css";
import ui from "./ui.module.css";

type Props = {
  index: number;
  task: MeetingTask;
  isDone: boolean;
  isActive: boolean;
  hasQuote: boolean;
  showAssignee: boolean;
  /** На задачу навели мышь. */
  onHover: () => void;
  onShowQuote: () => void;
  onToggle: () => void;
};

/** Список может появиться прямо под курсором. Это ещё не значит, что человек навёл на него мышь. */
export function isRealMove(event: React.PointerEvent) {
  return event.pointerType === "mouse" && (event.movementX !== 0 || event.movementY !== 0);
}

export function TaskItem(props: Props) {
  const { index, task, isDone, isActive, hasQuote, onHover, onShowQuote, onToggle } = props;
  const assignee = props.showAssignee ? task.assignee : null;

  return (
    <li
      className={styles.task}
      data-task={index}
      data-active={isActive}
      data-done={isDone}
      style={{ viewTransitionName: `task-${index}` }}
      onPointerMove={(event) => {
        if (!isActive && isRealMove(event)) onHover();
      }}
    >
      {/* Розовый номер значит, что такая же пометка есть в расшифровке. */}
      <span
        data-badge
        id={`task-number-${index}`}
        className={styles.number}
        data-found={hasQuote}
        aria-hidden="true"
      >
        {index + 1}
      </span>

      <div data-content className={styles.content}>
        <p className={styles.title}>
          <span>{task.title}</span>
        </p>
        {(assignee || task.deadline) && (
          <p className={styles.meta}>
            {assignee && (
              <span>
                Отвечает: <b>{assignee}</b>
              </span>
            )}
            {task.deadline && (
              <span>
                Срок: <b>{task.deadline}</b>
              </span>
            )}
          </p>
        )}
        {hasQuote ? (
          <button type="button" className={`${ui.link} ${styles.source}`} onClick={onShowQuote}>
            Показать в тексте
          </button>
        ) : (
          <p className={styles.warning}>Не нашли точной фразы в тексте. Проверьте эту задачу.</p>
        )}
      </div>

      <input
        data-content
        type="checkbox"
        className={styles.check}
        checked={isDone}
        aria-label={`Задача выполнена: ${task.title}`}
        onChange={(event) => {
          // Выполненная задача падает каплей в воду.
          const { left, width, bottom } = event.target.getBoundingClientRect();
          if (!isDone) water.drip(left + width / 2, bottom, 9);
          onToggle();
        }}
      />
    </li>
  );
}
