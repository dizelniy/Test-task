import { useEffect, useRef } from "react";
import type { Filler } from "@/lib/fillers";
import { floats } from "@/lib/floats";
import styles from "./WordTank.module.css";

/** Плавают, пока своего текста нет. */
const COMMON = ["ну", "короче", "меня слышно?", "как бы", "в общем", "на самом деле", "типа", "вот", "так сказать", "то есть", "если честно"];

/** Место в воде, где плавают слова-паразиты. Когда встречу начинают разбирать, их смывает. */
export function WordTank({ fillers }: { fillers: Filler[] }) {
  const tank = useRef<HTMLDivElement>(null);
  const words = fillers.length > 0 ? fillers.map(({ text }) => text) : COMMON;
  const key = words.join("|");

  useEffect(() => {
    const element = tank.current!;
    const place = () => {
      const { left, top, width, height } = element.getBoundingClientRect();
      floats.fill(key.split("|"), { left, top, width, height });
    };

    // Слова измеряются шрифтом, поэтому ждём, пока он загрузится.
    let observer: ResizeObserver | undefined;
    document.fonts.ready.then(() => {
      if (!element.isConnected) return;
      observer = new ResizeObserver(place);
      observer.observe(element);
    });
    addEventListener("resize", place);
    addEventListener("scroll", place, { passive: true });

    return () => {
      observer?.disconnect();
      removeEventListener("resize", place);
      removeEventListener("scroll", place);
    };
  }, [key]);

  useEffect(() => () => floats.drain(), []);

  return <div ref={tank} className={styles.tank} aria-hidden="true" />;
}
