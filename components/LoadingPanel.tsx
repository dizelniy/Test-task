import { useEffect, useRef, useState } from "react";
import { withNoun } from "@/lib/format";
import { water } from "@/lib/water";
import styles from "./LoadingPanel.module.css";

/** Ожидание: вода уходит, а надпись над водой тёмная, под водой — белая. */
export function LoadingPanel({ onCancel }: { onCancel: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(
    () =>
      water.onFrame(() => {
        const { top, left, width } = stage.current!.getBoundingClientRect();
        const line = water.surfaceAt(left + width / 2) - top;
        stage.current!.style.setProperty("--line", `${line.toFixed(1)}px`);
      }),
    [],
  );

  const elapsed = `Прошло ${withNoun(seconds, ["секунда", "секунды", "секунд"])}`;

  return (
    <section className={styles.panel} aria-label="Итоги встречи">
      <p role="status" className="visually-hidden">
        Обрабатываем встречу. Ищем договорённости и задачи.
      </p>

      <div ref={stage} className={styles.stage} aria-hidden="true">
        {[styles.dry, styles.wet].map((side) => (
          <div key={side} className={`${styles.copy} ${side}`}>
            <p className={styles.title}>Убираем воду</p>
            <p className={styles.text}>
              Ищем договорённости и задачи. Длинные встречи обрабатываются дольше.
            </p>
            <p className={styles.elapsed}>{elapsed}</p>
          </div>
        ))}
      </div>

      <button type="button" className={styles.cancel} onClick={onCancel}>
        Отменить
      </button>
    </section>
  );
}
