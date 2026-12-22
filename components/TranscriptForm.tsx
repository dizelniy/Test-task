import { useRef, useState } from "react";
import { EXAMPLE_TRANSCRIPT } from "@/lib/example";
import { acceptedFiles, isRecording, readTranscriptFile } from "@/lib/files";
import { countWords, withNoun } from "@/lib/format";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/schema";
import { sea } from "@/lib/sea";
import { usePageInput } from "@/lib/use-page-input";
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
  const [isListening, setIsListening] = useState(false);

  const words = countWords(value);
  const excess = value.trim().length - MAX_TRANSCRIPT_LENGTH;
  const message =
    excess > 0
      ? `Текст длиннее допустимого на ${withNoun(excess, ["знак", "знака", "знаков"])}. Разделите его на части.`
      : error;

  function change(text: string) {
    // Вставили сразу много текста: на берег накатывает волна.
    if (text.length - value.length > 40) sea.surge(0.3);
    onChange(text);
  }

  function submit() {
    if (excess > 0) return;
    if (!value.trim() && !recording) field.current?.focus();
    props.onSubmit();
  }

  async function openFile(file: File) {
    if (isRecording(file)) {
      if (canTranscribe) {
        sea.surge(0.3);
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

  const isDragging = usePageInput({
    onFile: (file) => {
      if (!isListening) openFile(file);
    },
    onText: (text) => {
      if (isListening) return;
      change([value.trimEnd(), text].filter(Boolean).join("\n\n"));
      field.current?.focus();
    },
  });

  return (
    <form
      className={styles.sheet}
      data-dragging={isDragging}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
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
            {words > 0 ? (
              <span className={styles.amount}>
                {withNoun(words, ["слово", "слова", "слов"])}
                <button type="button" className={ui.link} onClick={() => onChange("")}>
                  Очистить
                </button>
              </span>
            ) : (
              !recording && (
                <button
                  type="button"
                  className={ui.link}
                  onClick={() => {
                    change(EXAMPLE_TRANSCRIPT);
                    field.current?.focus({ preventScroll: true });
                  }}
                >
                  Взять пример
                </button>
              )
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
                : `Вставьте расшифровку или добавьте файл: ${canTranscribe ? "текст, аудио или видео" : "текст, Word или субтитры"}`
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
              <input
                ref={picker}
                type="file"
                accept={acceptedFiles(canTranscribe)}
                hidden
                onChange={(event) => {
                  if (event.target.files?.[0]) openFile(event.target.files[0]);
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
