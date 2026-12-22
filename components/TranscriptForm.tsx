import { useRef } from "react";
import { EXAMPLE_TRANSCRIPT } from "@/lib/example";
import { withNoun } from "@/lib/format";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/schema";
import styles from "./TranscriptForm.module.css";

type Props = {
  value: string;
  error?: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
};

export function TranscriptForm({ value, error, onChange, onSubmit }: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  const isEmpty = !value.trim();
  const excess = value.trim().length - MAX_TRANSCRIPT_LENGTH;

  const message =
    excess > 0
      ? `Текст длиннее допустимого на ${withNoun(excess, ["знак", "знака", "знаков"])}. Разделите его на части.`
      : error;

  return (
    <form
      className={styles.sheet}
      onSubmit={(event) => {
        event.preventDefault();
        if (excess > 0) return;
        if (isEmpty) field.current?.focus();
        onSubmit();
      }}
    >
      <label className={styles.label} htmlFor="transcript">
        Текст встречи
      </label>
      <textarea
        ref={field}
        id="transcript"
        className={styles.field}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Аня: Давайте решим, что показываем клиенту…"
        aria-invalid={Boolean(message)}
        aria-describedby="transcript-message"
        spellCheck={false}
        autoFocus
      />

      <div className={styles.footer}>
        <p id="transcript-message" className={styles.message} role="alert">
          {message}
        </p>
        {isEmpty && (
          <button
            type="button"
            className={styles.example}
            onClick={() => {
              onChange(EXAMPLE_TRANSCRIPT);
              field.current?.focus();
            }}
          >
            Подставить пример
          </button>
        )}
        <button type="submit" className={styles.submit}>
          {error && !isEmpty ? "Повторить запрос" : "Подвести итоги"}
        </button>
      </div>
    </form>
  );
}
