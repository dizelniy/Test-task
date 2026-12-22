import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@/lib/format";
import type { SpeechStage } from "@/lib/speech";
import { water } from "@/lib/water";
import styles from "./LoadingPanel.module.css";

type Props = {
  /** Что происходит с записью. null — модель читает готовый текст. */
  stage: SpeechStage | null;
  onCancel: () => void;
};

/** Ожидание: вода уходит, а надпись над водой тёмная, под водой — белая. */
export function LoadingPanel({ stage: speech, onCancel }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(
    () =>
      water.onFrame(() => {
        // Последний кадр может прийти, когда панель уже убрали с экрана.
        if (!stage.current) return;
        const { top, left, width } = stage.current.getBoundingClientRect();
        const line = water.surfaceAt(left + width / 2) - top;
        stage.current.style.setProperty("--line", `${line.toFixed(1)}px`);
      }),
    [],
  );

  const title = speech ? "Слушаем запись" : "Убираем воду";
  const text = speech
    ? describeSpeech(speech)
    : "Ищем договорённости и задачи. Обычно это занимает меньше минуты.";

  return (
    <section className={styles.panel} aria-label="Итоги встречи">
      <p role="status" className="visually-hidden">
        {title}. {text}
      </p>

      <div ref={stage} className={styles.stage} aria-hidden="true">
        {[styles.dry, styles.wet].map((side) => (
          <div key={side} className={`${styles.copy} ${side}`}>
            <p className={styles.title}>{title}</p>
            <p className={styles.text}>{text}</p>
            <p className={styles.elapsed}>{formatDuration(seconds)}</p>
          </div>
        ))}
      </div>

      <button type="button" className={styles.cancel} onClick={onCancel}>
        Отменить
      </button>
    </section>
  );
}

function describeSpeech(stage: SpeechStage) {
  switch (stage.name) {
    case "preparing":
      return stage.share > 0
        ? `Готовим запись: ${Math.round(stage.share * 100)}%.`
        : "Готовим запись к отправке.";
    case "sending":
      return "Отправляем запись.";
    case "listening":
      return "Различаем голоса и записываем, кто что сказал. Чем длиннее встреча, тем дольше ждать.";
  }
}
