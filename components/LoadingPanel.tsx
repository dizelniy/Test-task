import { useEffect, useMemo, useRef, useState } from "react";
import { findFillers } from "@/lib/fillers";
import { formatDuration } from "@/lib/format";
import type { SpeechStage } from "@/lib/speech";
import { useCalmWater, useShoreClip, useShoreline } from "@/lib/use-sea";
import styles from "./LoadingPanel.module.css";
import ui from "./ui.module.css";

type Props = {
  transcript: string;
  /** Что происходит с записью. null — модель читает готовый текст. */
  stage: SpeechStage | null;
  onCancel: () => void;
};

/** Ожидание: море залило весь экран, и в нём растворяются лишние слова. */
export function LoadingPanel({ transcript, stage, onCancel }: Props) {
  const panel = useShoreClip<HTMLElement>("sea");
  const status = useRef<HTMLDivElement>(null);
  const [seconds, setSeconds] = useState(0);

  useShoreline(() => -0.3 * innerWidth, 0.45);
  useCalmWater(() => status.current!.getBoundingClientRect());

  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const title = stage ? "Слушаем запись" : "Убираем воду";
  const text = stage
    ? describeSpeech(stage)
    : "Модель читает разговор и ищет договорённости. Обычно это занимает меньше минуты.";

  return (
    <section ref={panel} className={styles.panel} aria-label="Обработка встречи">
      <DissolvingWords transcript={transcript} />
      <div ref={status} className={styles.status}>
        <div role="status">
          <h2 className={styles.title}>{title}</h2>
          <p className={styles.text}>{text}</p>
        </div>
        <p className={styles.elapsed} role="timer">
          {formatDuration(seconds)}
        </p>
        <button type="button" className={`${ui.quiet} ${styles.cancel}`} onClick={onCancel}>
          Отменить
        </button>
      </div>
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

/** Плавают, если в самом тексте слов-паразитов не нашлось. */
const COMMON = ["ну", "короче", "меня слышно?", "как бы", "в общем", "типа", "вот", "то есть"];

const AMOUNT = 16;

function DissolvingWords({ transcript }: { transcript: string }) {
  const words = useMemo(() => {
    const found = findFillers(transcript).map(({ text }) => text);
    return found.length > 0 ? found : COMMON;
  }, [transcript]);

  return (
    <div className={styles.words} aria-hidden="true">
      {Array.from({ length: AMOUNT }, (_, i) => {
        // Равномерно по экрану, но не поверх надписи в середине: оттуда слова всплывают или тонут.
        const x = (i * 61.8 + 6) % 100;
        const y = (i * 38.2 + 10) % 90;
        const isLevelWithText = y > 24 && y < 72;
        const isBeside = isLevelWithText && (x < 16 || x > 84);
        const top = isLevelWithText && !isBeside ? (y < 48 ? y - 22 : y + 20) : y;
        const style = {
          "--x": `${x.toFixed(1)}%`,
          top: `${top.toFixed(1)}%`,
          fontSize: `${1.125 + ((i * 7) % 5) * 0.3}rem`,
          animationDelay: `${((i * 0.37) % 6).toFixed(2)}s`,
        };
        return (
          <span key={i} data-beside={isBeside} style={style as React.CSSProperties}>
            {words[i % words.length]}
          </span>
        );
      })}
    </div>
  );
}
