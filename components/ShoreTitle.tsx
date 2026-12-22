import { useShoreClip } from "@/lib/use-sea";
import styles from "./ShoreTitle.module.css";

const TITLE = "Сухой остаток";

/** Название лежит поперёк берега: на песке буквы тёмные, в воде белые. */
export function ShoreTitle() {
  const dry = useShoreClip<HTMLSpanElement>("sand");
  const wet = useShoreClip<HTMLSpanElement>("sea");

  return (
    <h1 className={styles.title} aria-label={TITLE}>
      <span ref={dry} aria-hidden="true">
        {TITLE}
      </span>
      <span ref={wet} className={styles.wet} aria-hidden="true">
        {TITLE}
      </span>
    </h1>
  );
}
