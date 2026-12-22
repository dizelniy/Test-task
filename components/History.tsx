import { withNoun } from "@/lib/format";
import { removeMeeting, type Meeting } from "@/lib/storage";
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

export function History({ meetings, onOpen }: Props) {
  return (
    <section className={styles.history} aria-labelledby="history">
      <h2 id="history" className={styles.heading}>
        Прошлые встречи
      </h2>
      <ul className={styles.list}>
        {meetings.map((meeting) => (
          <li key={meeting.id} className={styles.item}>
            <button type="button" className={styles.open} onClick={() => onOpen(meeting)}>
              <span className={styles.summary}>{meeting.result.summary}</span>
              <span className={styles.meta}>
                {dateFormat.format(meeting.id)}, {progress(meeting)}
              </span>
            </button>
            <button
              type="button"
              className={ui.link}
              aria-label={`Удалить встречу: ${dateFormat.format(meeting.id)}`}
              onClick={() => removeMeeting(meeting.id)}
            >
              Удалить
            </button>
          </li>
        ))}
      </ul>
      <p className={styles.note}>Хранятся только в этом браузере.</p>
    </section>
  );
}

function progress({ result, done }: Meeting) {
  const total = result.tasks.length;
  if (total === 0) return "без задач";
  if (done.length === 0) return withNoun(total, ["задача", "задачи", "задач"]);
  return `готово ${done.length} из ${total}`;
}
