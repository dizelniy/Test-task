import { useRef, useState } from "react";
import { EXAMPLE_TRANSCRIPT } from "@/lib/example";
import { acceptedFiles, isRecording, readTranscriptFile } from "@/lib/files";
import { countWords, withNoun } from "@/lib/format";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/schema";
import { water } from "@/lib/water";
import { Icon } from "./Icon";
import { Recorder } from "./Recorder";
import { RecordingCard } from "./RecordingCard";
import styles from "./TranscriptForm.module.css";
import ui from "./ui.module.css";

type Props = {
  value: string;
  /** Запись, которую нужно расшифровать. */
  recording: File | null;
  /** Подключена ли на сервере расшифровка записей. */
  canTranscribe: boolean;
  error?: string;
  /** Запрос уже был и не удался: кнопка предлагает повторить его. */
  canRetry: boolean;
  onChange: (value: string) => void;
  onRecording: (file: File | null) => void;
  onError: (message: string) => void;
  onSubmit: () => void;
};

export function TranscriptForm(props: Props) {
  const { value, recording, canTranscribe, error, canRetry, onChange, onRecording } = props;
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isListening, setIsListening] = useState(false);

  const words = countWords(value);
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
    if (!value.trim() && !recording) field.current?.focus();
    props.onSubmit();
  }

  async function openFile(file: File | undefined) {
    if (!file) return;

    if (isRecording(file)) {
      if (canTranscribe) {
        makeWaves();
        onRecording(file);
      } else {
        props.onError("Расшифровка записей не подключена. Вставьте текст встречи или откройте файл с ним.");
      }
      return;
    }

    try {
      change(await readTranscriptFile(file));
      field.current?.focus();
    } catch (reason) {
      props.onError((reason as Error).message);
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
      {isListening ? (
        <Recorder
          onDone={(file) => {
            setIsListening(false);
            onRecording(file);
          }}
          onCancel={() => setIsListening(false)}
          onError={(message) => {
            setIsListening(false);
            props.onError(message);
          }}
        />
      ) : (
        <>
          <div className={styles.top}>
            <label className={styles.label} htmlFor="transcript">
              Текст встречи
            </label>
            {words > 0 && (
              <span className={styles.amount}>
                {withNoun(words, ["слово", "слова", "слов"])}
                <button type="button" className={ui.link} onClick={() => onChange("")}>
                  Очистить
                </button>
              </span>
            )}
          </div>

          {recording && <RecordingCard file={recording} onRemove={() => onRecording(null)} />}

          <textarea
            ref={field}
            id="transcript"
            className={styles.field}
            value={value}
            onChange={(event) => change(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) submit();
            }}
            placeholder={
              recording
                ? "Можно добавить заметки к записи: имена участников, темы"
                : `Вставьте сюда расшифровку или добавьте файл${canTranscribe ? ": текст, аудио или видео" : ""}`
            }
            aria-invalid={Boolean(message)}
            aria-describedby="transcript-message"
            spellCheck={false}
          />

          <p id="transcript-message" className={styles.message} role="alert" key={message}>
            {message}
          </p>

          <div className={styles.bottom}>
            <div className={styles.sources}>
              <button type="button" className={ui.quiet} onClick={() => picker.current?.click()}>
                <Icon name="file" /> Открыть файл
              </button>
              {canTranscribe && !recording && (
                <button
                  type="button"
                  className={ui.quiet}
                  onClick={() => {
                    onRecording(null);
                    setIsListening(true);
                  }}
                >
                  <Icon name="mic" /> Записать
                </button>
              )}
              {!value && !recording && (
                <button
                  type="button"
                  className={ui.quiet}
                  onClick={() => {
                    change(EXAMPLE_TRANSCRIPT);
                    field.current?.focus({ preventScroll: true });
                  }}
                >
                  <Icon name="spark" /> Взять пример
                </button>
              )}
              <input
                ref={picker}
                type="file"
                accept={acceptedFiles(canTranscribe)}
                hidden
                onChange={(event) => {
                  openFile(event.target.files?.[0]);
                  event.target.value = "";
                }}
              />
            </div>
            <button type="submit" className={ui.primary}>
              {canRetry ? "Повторить запрос" : "Получить итоги"}
            </button>
          </div>
        </>
      )}

      {isDragging && <p className={styles.drop}>Отпустите файл</p>}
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
