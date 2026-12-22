import { useMemo } from "react";
import { findFillers } from "@/lib/fillers";
import { withNoun } from "@/lib/format";
import type { Meeting } from "@/lib/storage";
import { waterShare } from "@/lib/tasks";
import styles from "./Leftover.module.css";

/** Сколько слов ушло с водой и какое из лишних звучало чаще всего. */
export function Leftover({ meeting }: { meeting: Meeting }) {
  const { transcript } = meeting;
  const filler = useMemo(() => findFillers(transcript)[0], [transcript]);
  const { before, after, percent } = waterShare(transcript, meeting);
  if (percent === 0) return null;

  return (
    <p className={styles.leftover}>
      Было {withNoun(before, ["слово", "слова", "слов"])}, осталось {after}. Воды {percent}%
      {filler?.count > 1 &&
        `, чаще всего «${filler.text}»: ${withNoun(filler.count, ["раз", "раза", "раз"])}`}
      .
    </p>
  );
}
