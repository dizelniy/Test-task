"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { summaryToText } from "@/lib/format";
import type { MeetingSummary } from "@/lib/schema";
import { sea } from "@/lib/sea";
import { readShareLink } from "@/lib/share";
import { useShoreClip, useShoreline } from "@/lib/use-sea";
import { CopyButton } from "./CopyButton";
import { SeaCanvas } from "./SeaCanvas";
import { TaskText } from "./TaskText";
import styles from "./SharedSummary.module.css";
import ui from "./ui.module.css";

type Content = MeetingSummary | "loading" | "broken";

/** Итоги, которыми поделились. Все данные лежат в самой ссылке (см. lib/share.ts). */
export function SharedSummary() {
  const [content, setContent] = useState<Content>("loading");
  const page = useShoreClip<HTMLElement>("sand");
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const read = () => readShareLink(location.hash).then((result) => setContent(result ?? "broken"));
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  useShoreline(
    () =>
      sea.isWide
        ? page.current!.getBoundingClientRect().right + 60
        : end.current!.getBoundingClientRect().top + 50,
    0.9,
  );

  return (
    <>
      <SeaCanvas />
      <main ref={page} className={styles.page}>
        <header className={styles.header}>
          <p className={styles.logo}>Сухой остаток</p>
          <Link href="/" className={ui.quiet}>
            Разобрать свою встречу
          </Link>
        </header>

        {content === "broken" && (
          <section className={styles.block}>
            <h1 className={styles.heading}>Ссылка не открылась</h1>
            <p className={styles.summary}>
              Похоже, она скопировалась не целиком. Попросите прислать её ещё раз.
            </p>
          </section>
        )}

        {typeof content === "object" && (
          <>
            <section className={styles.block}>
              <h1 className={styles.heading}>Резюме встречи</h1>
              <p className={styles.summary}>{content.summary}</p>
              <CopyButton text={summaryToText(content)} className={ui.quiet} />
            </section>
            <section className={styles.block}>
              <h2 className={styles.heading}>Задачи</h2>
              {content.tasks.length === 0 ? (
                <p className={styles.summary}>На встрече не обсуждали задачи.</p>
              ) : (
                <ol className={styles.tasks}>
                  {content.tasks.map((task, i) => (
                    <li key={i} className={styles.task}>
                      <TaskText task={task} />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </>
        )}
      </main>
      <div ref={end} className={styles.water} />
    </>
  );
}
