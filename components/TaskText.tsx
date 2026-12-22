import type { MeetingTask } from "@/lib/schema";
import styles from "./TaskText.module.css";

type Props = {
  task: MeetingTask;
  showAssignee?: boolean;
  /** Кнопка рядом с ответственным. */
  children?: React.ReactNode;
};

/** Сама задача: что сделать, кто отвечает и к какому сроку. */
export function TaskText({ task, showAssignee = true, children }: Props) {
  return (
    <>
      <p className={styles.title}>
        <span>{task.title}</span>
      </p>
      <p className={styles.meta}>
        {showAssignee &&
          (task.assignee ? (
            <b>
              <span className="visually-hidden">Отвечает: </span>
              {task.assignee}
            </b>
          ) : (
            <span>
              {/* У задач, добавленных вручную, цитаты нет: о них на встрече не говорили. */}
              {task.quote ? "Ответственного не назвали" : "Без ответственного"}
            </span>
          ))}
        {children}
        {task.deadline && <span>Срок: {task.deadline}</span>}
      </p>
    </>
  );
}
