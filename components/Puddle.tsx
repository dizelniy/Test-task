import { useEffect, useRef } from "react";
import { withNoun } from "@/lib/format";
import { water } from "@/lib/water";
import styles from "./Puddle.module.css";

type Props = { before: number; after: number; percent: number };

/** Всё, что осталось от воды: лужица у нижнего края со счётом слитых слов. */
export function Puddle({ before, after, percent }: Props) {
  const puddle = useRef<HTMLElement>(null);

  useEffect(() => {
    const settle = () => water.moveTo(innerHeight - puddle.current!.offsetHeight, 0.45);
    settle();
    addEventListener("resize", settle);
    return () => removeEventListener("resize", settle);
  }, []);

  return (
    <footer ref={puddle} className={styles.puddle}>
      {percent > 0 ? (
        <>
          <p className={styles.share}>Слили {percent}% воды</p>
          <p className={styles.words}>
            Было {withNoun(before, ["слово", "слова", "слов"])}, осталось {after}
          </p>
        </>
      ) : (
        <p className={styles.share}>Короткая встреча, сливать нечего</p>
      )}
    </footer>
  );
}
