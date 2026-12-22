import { useRef, useState } from "react";
import { EXAMPLE_TRANSCRIPT } from "@/lib/example";
import { ACCEPTED_FILES, readTranscriptFile } from "@/lib/files";
import { withNoun } from "@/lib/format";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/schema";
import { water } from "@/lib/water";
import styles from "./TranscriptForm.module.css";
import ui from "./ui.module.css";

type Props = {
  value: string;
  error?: string;
  /** Запрос уже был и не удался: кнопка предлагает повторить его. */
  canRetry: boolean;
  onChange: (value: string) => void;
  onError: (message: string) => void;
  onSubmit: () => void;
};

export function TranscriptForm({ value, error, canRetry, onChange, onError, onSubmit }: Props) {
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const excess = value.trim().length - MAX_TRANSCRIPT_LENGTH;
  const message =
    excess > 0
      ? `Текст длиннее допустимого на ${withNoun(excess, ["знак", "знака", "знаков"])}. Разделите его на части.`
      : error;

  function change(text: string) {
    // Вставили сразу много текста: он плюхается в воду.
    if (text.length - value.length > 40) makeWaves();
    onChange(text);
  }

  function submit() {
    if (excess > 0) return;
    if (!value.trim()) field.current?.focus();
    onSubmit();
  }

  async function openFile(file: File | undefined) {
    if (!file) return;
    try {
      change(await readTranscriptFile(file));
      field.current?.focus();
    } catch (reason) {
      onError((reason as Error).message);
    }
  }

  return (
    <form
      data-dry
      className={styles.sheet}
      data-dragging={isDragging}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        openFile(event.dataTransfer.files[0]);
      }}
    >
      <div className={styles.top}>
        <label className={styles.label} htmlFor="transcript">
          Текст встречи
        </label>
        <div className={styles.sources}>
          <button type="button" className={ui.link} onClick={() => picker.current?.click()}>
            Открыть файл
          </button>
          <button
            type="button"
            className={ui.link}
            onClick={() => {
              change(EXAMPLE_TRANSCRIPT);
              field.current?.focus({ preventScroll: true });
            }}
          >
            Подставить пример
          </button>
          <input
            ref={picker}
            type="file"
            accept={ACCEPTED_FILES}
            hidden
            onChange={(event) => {
              openFile(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
        </div>
      </div>

      <textarea
        ref={field}
        id="transcript"
        className={styles.field}
        value={value}
        onChange={(event) => change(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) submit();
        }}
        placeholder={"Аня: Давайте решим, что показываем клиенту.\nБорис: Предлагаю начать с формы заказа…"}
        aria-invalid={Boolean(message)}
        aria-describedby="transcript-message"
        spellCheck={false}
      />

      <div className={styles.bottom}>
        <p id="transcript-message" className={styles.message} role="alert" key={message}>
          {message}
        </p>
        <button type="submit" className={ui.primary}>
          {canRetry ? "Повторить запрос" : "Убрать воду"}
        </button>
      </div>

      {isDragging && <p className={styles.drop}>Отпустите файл, и текст появится здесь</p>}
    </form>
  );
}

function makeWaves() {
  const count = Math.ceil(water.width / 240);
  for (let i = 0; i < count; i++) {
    const x = ((i + Math.random()) / count) * water.width;
    setTimeout(() => water.splash(x, 26), Math.random() * 350);
  }
}
