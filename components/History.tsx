import { useState } from "react";
import { withNoun } from "@/lib/format";
import { removeMeeting, type Meeting } from "@/lib/storage";
import { Icon } from "./Icon";
import styles from "./History.module.css";
import ui from "./ui.module.css";

const dateFormat = new Intl.DateTimeFormat("ru", {
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
});

type Props = {
  meetings: Meeting[];
  onOpen: (meeting: Meeting) => void;
};

/** Остальные встречи открываются по кнопке, чтобы не вытеснять главное. */
const SHORT_LIST = 3;

export function History({ meetings, onOpen }: Props) {
  const [isFull, setIsFull] = useState(false);
  const shown = isFull ? meetings : meetings.slice(0, SHORT_LIST);

  return (
    <section className={styles.history} aria-labelledby="history">
      <h2 id="history" className={styles.heading}>
        Прошлые встречи
      </h2>
      <ul className={styles.list}>
        {shown.map((meeting) => (
          <li key={meeting.id} className={styles.item}>
            <button type="button" className={styles.open} onClick={() => onOpen(meeting)}>
              <span className={styles.summary}>{meeting.summary}</span>
              <span className={styles.meta}>
                {dateFormat.format(meeting.id)}, {progress(meeting)}
              </span>
            </button>
            <button
              type="button"
              className={`${ui.icon} ${styles.remove}`}
              title="Удалить"
              aria-label={`Удалить встречу: ${dateFormat.format(meeting.id)}`}
              onClick={() => removeMeeting(meeting.id)}
            >
              <Icon name="close" />
            </button>
          </li>
        ))}
      </ul>
      {meetings.length > SHORT_LIST && !isFull && (
        <button type="button" className={ui.link} onClick={() => setIsFull(true)}>
          Показать все {meetings.length}
        </button>
      )}
    </section>
  );
}

function progress({ tasks }: Meeting) {
  const done = tasks.filter((task) => task.isDone).length;
  if (tasks.length === 0) return "без задач";
  if (done === 0) return withNoun(tasks.length, ["задача", "задачи", "задач"]);
  return `готово ${done} из ${tasks.length}`;
}
