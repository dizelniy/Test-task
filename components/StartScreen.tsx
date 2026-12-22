import { useDeferredValue, useMemo, useRef } from "react";
import { findFillers, type Filler } from "@/lib/fillers";
import { withNoun } from "@/lib/format";
import { sea } from "@/lib/sea";
import type { Meeting } from "@/lib/storage";
import { useCalmWater, useShoreline } from "@/lib/use-sea";
import { History } from "./History";
import { ShoreTitle } from "./ShoreTitle";
import styles from "./StartScreen.module.css";

type Props = {
  draft: string;
  meetings: Meeting[];
  /** Запрос ушёл: экран смывает волной. */
  isLeaving: boolean;
  onOpen: (id: number) => void;
  /** Форма с текстом встречи. */
  children: React.ReactNode;
};

/** Расшифровка такой длины придвигает воду ближе всего. */
const FULL_LENGTH = 30_000;

/** Первый экран: название поперёк берега, подсказка на песке и лист для текста. */
export function StartScreen({ draft, meetings, isLeaving, onOpen, children }: Props) {
  const screen = useRef<HTMLElement>(null);
  const aside = useRef<HTMLDivElement>(null);
  const fullness = Math.min(1, Math.sqrt(draft.length / FULL_LENGTH));

  // Чем длиннее разговор, тем больше воды.
  useShoreline(
    () => {
      if (sea.isWide) return aside.current!.getBoundingClientRect().right + 120 - fullness * 45;
      const form = screen.current!.querySelector("form")!.getBoundingClientRect();
      return form.top + 110 - fullness * 60;
    },
    0.7,
    `${fullness} ${isLeaving}`,
  );

  // На телефоне под листом, прямо в воде, лежат прошлые встречи и подпись.
  useCalmWater(() => {
    if (sea.isWide) return null;
    const { left, right, bottom } = screen.current!.getBoundingClientRect();
    const form = screen.current!.querySelector("form")!.getBoundingClientRect();
    return { left, right, top: form.bottom, bottom };
  });

  return (
    <main
      ref={screen}
      className={styles.start}
      data-leaving={isLeaving || undefined}
      inert={isLeaving}
    >
      <ShoreTitle />
      <div ref={aside} className={styles.aside}>
        <Lead draft={draft} />
        {meetings.length > 0 ? (
          <History meetings={meetings} onOpen={({ id }) => onOpen(id)} />
        ) : (
          <Sample />
        )}
        <p className={styles.privacy}>
          Текст читает DeepSeek через сервис OpenRouter. Модель бесплатная, поэтому секретное лучше
          не&nbsp;вставлять. Прошлые встречи хранятся только в&nbsp;этом браузере.
        </p>
      </div>
      {children}
    </main>
  );
}

function Lead({ draft }: { draft: string }) {
  // Пересчёт длинного текста не должен задерживать набор.
  const deferredDraft = useDeferredValue(draft);
  const fillers = useMemo(() => findFillers(deferredDraft), [deferredDraft]);
  const hasWater = fillers.length > 0 && fillers[0].count > 1;

  return (
    <p className={styles.lead}>
      {hasWater
        ? `Нашли воду: ${fillers.slice(0, 2).map(describeFiller).join(", ")}. Останутся только договорённости и\u00a0задачи.`
        : "Вставьте разговор. Вода уйдёт, на\u00a0берегу останутся договорённости и\u00a0задачи."}
    </p>
  );
}

function describeFiller({ text, count }: Filler) {
  return `«${text}» ${withNoun(count, ["раз", "раза", "раз"])}`;
}

/** Пока прошлых встреч нет, показываем, как выглядят задачи. */
function Sample() {
  return (
    <div className={styles.sample}>
      <p>Например, вот что останется:</p>
      <ul>
        <li>
          Сверить смету с подрядчиком
          <span>Вера, до четверга</span>
        </li>
        <li>
          Забронировать переговорную
          <span>Тимур</span>
        </li>
      </ul>
    </div>
  );
}
