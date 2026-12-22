import { useEffect, useId, useRef, useState } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import type { MeetingTask } from "@/lib/schema";
import styles from "./TaskEditor.module.css";
import ui from "./ui.module.css";

type Props = {
  /** Нет задачи — создаём новую. */
  task?: MeetingTask;
  /** В какое поле сразу поставить курсор. */
  startWith?: "title" | "assignee";
  onSave: (task: MeetingTask) => void;
  onCancel: () => void;
  onRemove?: () => void;
};

export function TaskEditor({ task, startWith = "title", onSave, onCancel, onRemove }: Props) {
  const [error, setError] = useState(false);
  const titleId = useId();
  const formRef = useRef<HTMLFormElement>(null);

  // Форма выше самой задачи, и её кнопки могут оказаться за нижним краем экрана.
  useEffect(() => {
    formRef.current!.scrollIntoView({ block: "nearest", behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, []);

  function save(form: HTMLFormElement) {
    const data = new FormData(form);
    // Вставленный текст может прийти с переносами строк, а в списке задача — одна фраза.
    const read = (name: string) => String(data.get(name)).replace(/\s+/g, " ").trim();

    if (!read("title")) {
      setError(true);
      form.querySelector("textarea")!.focus();
      return;
    }
    onSave({
      title: read("title"),
      assignee: read("assignee") || null,
      deadline: read("deadline") || null,
      quote: task?.quote ?? "",
    });
  }

  return (
    <form
      ref={formRef}
      className={styles.editor}
      onSubmit={(event) => {
        event.preventDefault();
        save(event.currentTarget);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") onCancel();
        // Поле задачи многострочное, чтобы её было видно целиком, но Enter всё равно сохраняет.
        if (event.key === "Enter" && event.target instanceof HTMLTextAreaElement) {
          event.preventDefault();
          event.currentTarget.requestSubmit();
        }
      }}
    >
      <div className={`${styles.field} ${styles.wide}`}>
        <label htmlFor={titleId}>Задача</label>
        <textarea
          id={titleId}
          name="title"
          rows={2}
          className={styles.input}
          defaultValue={task?.title}
          placeholder="Что нужно сделать"
          autoFocus={startWith === "title"}
          aria-invalid={error}
        />
      </div>
      <label className={styles.field}>
        Кто отвечает
        <input
          name="assignee"
          className={styles.input}
          defaultValue={task?.assignee ?? ""}
          autoFocus={startWith === "assignee"}
          placeholder="Не назвали"
          autoComplete="off"
        />
      </label>
      <label className={styles.field}>
        Срок
        <input
          name="deadline"
          className={styles.input}
          defaultValue={task?.deadline ?? ""}
          placeholder="Не назвали"
          autoComplete="off"
        />
      </label>

      {error && (
        <p className={styles.error} role="alert">
          Напишите, что нужно сделать.
        </p>
      )}

      <div className={styles.actions}>
        <button type="submit" className={ui.solid}>
          Сохранить
        </button>
        <button type="button" className={ui.quiet} onClick={onCancel}>
          Отменить
        </button>
        {onRemove && (
          <button type="button" className={`${ui.link} ${styles.remove}`} onClick={onRemove}>
            Удалить задачу
          </button>
        )}
      </div>
    </form>
  );
}
