import { useEffect, useRef, useState } from "react";
import { googleCalendarUrl, toCalendarFile } from "@/lib/calendar";
import { suggestDate } from "@/lib/dates";
import { download } from "@/lib/export";
import type { MeetingTask } from "@/lib/schema";
import { Icon } from "./Icon";
import styles from "./CalendarDialog.module.css";
import ui from "./ui.module.css";

/**
 * Перенос задачи в календарь. Дату выбирает человек: на встрече говорят «до среды»,
 * а какая это среда, приложение может только предположить.
 */
export function CalendarDialog({ task, onClose }: { task: MeetingTask; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [suggested] = useState(() => task.deadline && suggestDate(task.deadline));
  const [date, setDate] = useState(suggested || "");

  useEffect(() => dialog.current!.showModal(), []);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby="calendar-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <div className={styles.content}>
        <div className={styles.top}>
          <h2 id="calendar-title" className={styles.heading}>
            Когда напомнить?
          </h2>
          <button
            type="button"
            className={ui.icon}
            aria-label="Закрыть"
            onClick={() => dialog.current!.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <p className={styles.task}>{task.title}</p>

        <label className={styles.field}>
          Дата
          <input
            type="date"
            className={styles.date}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <p className={styles.hint}>
          {suggested
            ? `На встрече сказали «${task.deadline}». Дату посчитали от сегодняшнего дня, проверьте её.`
            : task.deadline
              ? `На встрече сказали «${task.deadline}». Выберите дату сами.`
              : "На встрече срок не назвали. Выберите дату сами."}
        </p>

        <div className={styles.actions} data-ready={Boolean(date)}>
          <a
            className={ui.primary}
            href={date ? googleCalendarUrl(task, date) : undefined}
            aria-disabled={!date}
            target="_blank"
            rel="noreferrer"
          >
            Google Календарь
          </a>
          <button
            type="button"
            className={ui.quiet}
            disabled={!date}
            onClick={() => download("zadacha.ics", toCalendarFile(task, date), "text/calendar")}
          >
            Файл для другого календаря
          </button>
        </div>
      </div>
    </dialog>
  );
}
