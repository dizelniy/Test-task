import { useEffect, useRef, useState } from "react";
import { download, toCsv, toMarkdown } from "@/lib/export";
import { summaryToText } from "@/lib/format";
import { createShareLink } from "@/lib/share";
import type { Meeting } from "@/lib/storage";
import { CopyButton } from "./CopyButton";
import { Icon } from "./Icon";
import styles from "./ResultActions.module.css";
import ui from "./ui.module.css";

/** Что можно сделать с итогами: отправить коллегам, скопировать, перенести в трекер. */
export function ResultActions({ meeting }: { meeting: Meeting }) {
  const [shared, setShared] = useState<"copied" | "failed" | null>(null);

  async function share() {
    const url = await createShareLink(meeting);

    // На телефоне открываем привычное меню «Поделиться», на компьютере копируем ссылку.
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      await navigator.share({ title: "Итоги встречи", url }).catch(() => {});
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setShared("copied");
    } catch {
      setShared("failed");
    }
  }

  return (
    <div className={styles.actions}>
      <button type="button" className={`${ui.quiet} ${styles.action}`} onClick={share}>
        <Icon name="link" /> Поделиться
      </button>
      <CopyButton text={summaryToText(meeting)} className={`${ui.quiet} ${styles.action}`} />
      <DownloadMenu meeting={meeting} />

      <p className={styles.note} role="status">
        {shared === "copied" &&
          "Ссылка скопирована. В ней только итоги, без расшифровки. Откроет любой, кому вы её отправите."}
        {shared === "failed" && "Браузер не дал скопировать ссылку. Разрешите доступ к буферу обмена."}
      </p>
    </div>
  );
}

function DownloadMenu({ meeting }: { meeting: Meeting }) {
  const [isOpen, setIsOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const close = (event: Event) => {
      if (!menu.current!.contains(event.target as Node)) setIsOpen(false);
    };
    addEventListener("pointerdown", close);
    addEventListener("focusin", close);
    return () => {
      removeEventListener("pointerdown", close);
      removeEventListener("focusin", close);
    };
  }, [isOpen]);

  const formats = [
    {
      title: "Таблица задач, .csv",
      about: "Для Jira, Notion, Asana и Excel",
      save: () => download("zadachi.csv", toCsv(meeting.tasks), "text/csv"),
    },
    {
      title: "Документ, .md",
      about: "Резюме и задачи с галочками",
      save: () =>
        download(
          "itogi-vstrechi.md",
          toMarkdown(meeting, (i) => meeting.tasks[i].isDone),
          "text/markdown",
        ),
    },
  ];

  return (
    <div
      ref={menu}
      className={styles.menu}
      onKeyDown={(event) => {
        if (event.key === "Escape") setIsOpen(false);
      }}
    >
      <button
        type="button"
        className={`${ui.quiet} ${styles.action}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Icon name="download" /> Скачать
      </button>
      {isOpen && (
        <ul className={styles.formats}>
          {formats.map(({ title, about, save }) => (
            <li key={title}>
              <button
                type="button"
                className={styles.format}
                onClick={() => {
                  save();
                  setIsOpen(false);
                }}
              >
                <b>{title}</b>
                {about}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
