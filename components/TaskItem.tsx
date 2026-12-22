import { useLayoutEffect, useRef, useState } from "react";
import { flyFromTranscript } from "@/lib/flight";
import type { MeetingTask } from "@/lib/schema";
import { sea } from "@/lib/sea";
import type { Task } from "@/lib/storage";
import { CalendarDialog } from "./CalendarDialog";
import { Icon } from "./Icon";
import { TaskEditor } from "./TaskEditor";
import { TaskText } from "./TaskText";
import styles from "./TaskItem.module.css";
import ui from "./ui.module.css";

type Props = {
  index: number;
  task: Task;
  isActive: boolean;
  /** Нашлась ли цитата в расшифровке. */
  hasQuote: boolean;
  showAssignee: boolean;
  /** Модель ещё пишет ответ: задача прилетает из текста, а править её пока рано. */
  isStreaming: boolean;
  /** На задачу навели мышь. */
  onHover: () => void;
  onShowQuote: () => void;
  onChange: (change: Partial<Task>) => void;
  onRemove: () => void;
};

/** Список может появиться прямо под курсором. Это ещё не значит, что человек навёл на него мышь. */
export function isRealMove(event: React.PointerEvent) {
  return event.pointerType === "mouse" && (event.movementX !== 0 || event.movementY !== 0);
}

export function TaskItem(props: Props) {
  const { index, task, isActive, hasQuote, isStreaming, onHover, onShowQuote, onChange } = props;
  const item = useRef<HTMLLIElement>(null);
  const isNew = useRef(isStreaming);
  const [open, setOpen] = useState<"editor" | "assignee" | "calendar" | null>(null);

  useLayoutEffect(() => {
    if (isNew.current) flyFromTranscript(item.current!, index);
    isNew.current = false;
  }, [index]);

  if (open === "editor" || open === "assignee") {
    return (
      <li className={styles.task} data-editing>
        <TaskEditor
          task={task}
          startWith={open === "assignee" ? "assignee" : "title"}
          onSave={(change: MeetingTask) => {
            onChange(change);
            setOpen(null);
          }}
          onCancel={() => setOpen(null)}
          onRemove={props.onRemove}
        />
      </li>
    );
  }

  return (
    <li
      ref={item}
      className={styles.task}
      data-active={isActive}
      data-done={task.isDone}
      style={{ viewTransitionName: `task-${task.id}` }}
      onPointerMove={(event) => {
        if (!isActive && isRealMove(event)) onHover();
      }}
    >
      <input
        type="checkbox"
        className={styles.check}
        checked={task.isDone}
        disabled={isStreaming}
        aria-label={`Задача выполнена: ${task.title}`}
        onChange={() => {
          // Море радуется вместе с вами: выполненная задача поднимает волну.
          if (!task.isDone) sea.surge(0.16);
          onChange({ isDone: !task.isDone });
        }}
      />

      <div className={styles.content}>
        <TaskText task={task} showAssignee={props.showAssignee}>
          {!task.assignee && !isStreaming && props.showAssignee && (
            <button
              type="button"
              className={ui.link}
              aria-label={`Вписать ответственного: ${task.title}`}
              onClick={() => setOpen("assignee")}
            >
              Вписать
            </button>
          )}
        </TaskText>

        {hasQuote && (
          <button
            type="button"
            data-quote
            id={`task-quote-${index}`}
            className={styles.quote}
            title="Показать в расшифровке"
            onClick={onShowQuote}
          >
            <span className="visually-hidden">Показать в расшифровке: </span>
            «{trimQuote(task.quote)}»
          </button>
        )}
        {/* У задач, добавленных вручную, цитаты нет, и проверять нечего. */}
        {!hasQuote && task.quote && (
          <p className={styles.warning}>Не нашли точной фразы в тексте. Проверьте эту задачу.</p>
        )}
      </div>

      {!isStreaming && (
        <div className={styles.actions}>
          <button
            type="button"
            className={ui.icon}
            title="Добавить в календарь"
            aria-label={`Добавить в календарь: ${task.title}`}
            onClick={() => setOpen("calendar")}
          >
            <Icon name="calendar" />
          </button>
          <button
            type="button"
            className={ui.icon}
            title="Изменить"
            aria-label={`Изменить: ${task.title}`}
            onClick={() => setOpen("editor")}
          >
            <Icon name="pencil" />
          </button>
        </div>
      )}

      {open === "calendar" && <CalendarDialog task={task} onClose={() => setOpen(null)} />}
    </li>
  );
}

/** Точка перед закрывающей кавычкой не нужна, а вопрос и восклицание остаются. */
function trimQuote(quote: string) {
  return quote.trim().replace(/[.…,;:]+$/, "");
}
