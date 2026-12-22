import { useEffect, useRef, useState } from "react";
import { formatDuration } from "@/lib/format";
import { sea } from "@/lib/sea";
import styles from "./Recorder.module.css";
import ui from "./ui.module.css";

const BARS = 36;

/**
 * Браузер настраивает микрофон для звонков: убирает всё, что похоже на эхо и шум. На встрече так
 * пропадают голоса из динамиков и тех, кто сидит далеко. Оставляем только выравнивание громкости.
 */
const MICROPHONE: MediaTrackConstraints = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: true,
};

type Props = {
  onDone: (file: File) => void;
  onCancel: () => void;
  onError: (message: string) => void;
};

/** Записывает встречу с микрофона. От голоса по воде идут круги. */
export function Recorder({ onDone, onCancel, onError }: Props) {
  const bars = useRef<HTMLDivElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const handlers = useRef({ onDone, onError });
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    handlers.current = { onDone, onError };
  });

  useEffect(() => {
    let isClosed = false;
    let release = () => {};

    async function start() {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: MICROPHONE });
      } catch {
        if (!isClosed) {
          handlers.current.onError(
            "Нет доступа к микрофону. Разрешите его в настройках браузера или откройте готовую запись.",
          );
        }
        return;
      }

      const stopStream = () => stream.getTracks().forEach((track) => track.stop());
      if (isClosed) return stopStream();

      const chunks: Blob[] = [];
      const media = new MediaRecorder(stream);
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = () => {
        if (!isClosed) handlers.current.onDone(toFile(chunks, media.mimeType));
      };
      media.start(1000);
      recorder.current = media;
      setStartedAt(Date.now());

      const stopMeter = showVoice(stream, bars.current!);
      // Телефон не должен погасить экран посреди встречи: запись тогда остановится.
      const lock = navigator.wakeLock?.request("screen").catch(() => null);

      release = () => {
        stopMeter();
        stopStream();
        lock?.then((screen) => screen?.release());
      };
    }

    start();
    return () => {
      isClosed = true;
      release();
    };
  }, []);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 250);

    // Случайно закрытая вкладка стёрла бы запись.
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    addEventListener("beforeunload", warn);
    return () => {
      clearInterval(timer);
      removeEventListener("beforeunload", warn);
    };
  }, [startedAt]);

  return (
    <div className={styles.recorder}>
      <p className={styles.status} role="status">
        {startedAt === null ? "Разрешите доступ к микрофону" : "Идёт запись"}
      </p>
      <p className={styles.time} role="timer">
        {formatDuration(seconds)}
      </p>
      <div ref={bars} className={styles.bars} aria-hidden="true">
        {Array.from({ length: BARS }, (_, i) => (
          <span key={i} />
        ))}
      </div>
      <div className={styles.actions}>
        <button type="button" className={ui.quiet} onClick={onCancel}>
          Отменить
        </button>
        <button
          type="button"
          className={ui.primary}
          disabled={startedAt === null}
          onClick={() => recorder.current?.stop()}
        >
          Закончить запись
        </button>
      </div>
    </div>
  );
}

/** Полоски показывают громкость за последние секунды, а по воде от голоса расходятся круги. */
function showVoice(stream: MediaStream, bars: HTMLElement) {
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const levels: number[] = Array(bars.children.length).fill(0);

  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples);
    const power = samples.reduce((sum, value) => sum + value * value, 0) / samples.length;
    const level = Math.min(1, Math.sqrt(power) * 5);

    levels.push(level);
    levels.shift();
    levels.forEach((value, i) => {
      (bars.children[i] as HTMLElement).style.scale = `1 ${0.06 + value * 0.94}`;
    });
    if (level > 0.15 && Math.random() < 0.3) {
      sea.touch(Math.random() * sea.width, Math.random() * sea.height, level);
    }
  }, 80);

  return () => {
    clearInterval(timer);
    context.close();
  };
}

function toFile(chunks: Blob[], type: string) {
  const time = new Date().toLocaleString("ru", {
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  });
  const extension = type.includes("mp4") ? "m4a" : "webm";
  return new File(chunks, `Запись ${time}.${extension}`, { type: type.split(";")[0] });
}
