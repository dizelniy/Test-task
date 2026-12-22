"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { MeetingSummary } from "@/lib/schema";
import { readShareLink } from "@/lib/share";
import { water } from "@/lib/water";
import { CopyButton } from "./CopyButton";
import { TaskText } from "./TaskText";
import { WaterCanvas } from "./WaterCanvas";
import { summaryToText } from "@/lib/format";
import styles from "./SharedSummary.module.css";
import ui from "./ui.module.css";

type Content = MeetingSummary | "loading" | "broken";

/** Итоги, которыми поделились. Все данные лежат в самой ссылке (см. lib/share.ts). */
export function SharedSummary() {
  const [content, setContent] = useState<Content>("loading");

  useEffect(() => {
    const read = () => readShareLink(location.hash).then((result) => setContent(result ?? "broken"));
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);

  useEffect(() => {
    const settle = () => water.moveTo(innerHeight - 56, 0.45);
    settle();
    addEventListener("resize", settle);
    return () => removeEventListener("resize", settle);
  }, []);

  return (
    <>
      <WaterCanvas />
      <main className={styles.page}>
        <header className={styles.header}>
          <p className={styles.logo}>Сухой остаток</p>
          <Link href="/" className={ui.primary}>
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
              <CopyButton text={summaryToText(content)} className={`${ui.quiet} ${styles.copy}`} />
            </section>
            <section className={styles.block}>
              <h2 className={styles.subheading}>Задачи</h2>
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
    </>
  );
}
