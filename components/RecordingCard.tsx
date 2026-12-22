import { formatFileSize } from "@/lib/format";
import { Icon } from "./Icon";
import styles from "./RecordingCard.module.css";
import ui from "./ui.module.css";

/** Выбранная запись встречи: её расшифруют после нажатия на главную кнопку. */
export function RecordingCard({ file, onRemove }: { file: File; onRemove: () => void }) {
  return (
    <div className={styles.card}>
      <span className={styles.sign}>
        <Icon name="mic" />
      </span>
      <div className={styles.about}>
        <p className={styles.name}>{file.name}</p>
        <p className={styles.note}>
          {formatFileSize(file.size)}. Речь в текст превратит Speechmatics, итоги соберёт Anthropic.
        </p>
      </div>
      <button type="button" className={ui.icon} aria-label="Убрать запись" onClick={onRemove}>
        <Icon name="close" />
      </button>
    </div>
  );
}
