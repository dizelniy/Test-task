import type { MeetingTask } from "@/lib/schema";
import styles from "./TaskText.module.css";

type Props = {
  task: MeetingTask;
  showAssignee?: boolean;
};

/** Сама задача: что сделать, кто отвечает и к какому сроку. */
export function TaskText({ task, showAssignee = true }: Props) {
  const assignee = showAssignee ? task.assignee : null;

  return (
    <>
      <p className={styles.title}>
        <span>{task.title}</span>
      </p>
      {(assignee || task.deadline) && (
        <p className={styles.meta}>
          {assignee && (
            <span className={styles.person}>
              <span className="visually-hidden">Отвечает: </span>
              {assignee}
            </span>
          )}
          {task.deadline && <span>Срок: {task.deadline}</span>}
        </p>
      )}
    </>
  );
}
