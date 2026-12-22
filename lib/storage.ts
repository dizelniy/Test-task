import { useSyncExternalStore } from "react";
import type { MeetingSummary } from "./schema";

export type Meeting = {
  /** Время разбора, оно же идентификатор. */
  id: number;
  transcript: string;
  result: MeetingSummary;
  /** Номера выполненных задач. */
  done: number[];
};

const MAX_MEETINGS = 20;

/**
 * Значение, которое переживает перезагрузку страницы. Хранится только в этом браузере.
 * Если хранилище недоступно или переполнено, всё работает как обычно, но до закрытия вкладки.
 */
function createStore<T>(key: string, empty: T) {
  const listeners = new Set<() => void>();
  let value: T | undefined;
  let timer: ReturnType<typeof setTimeout>;

  function read(): T {
    if (value === undefined) {
      try {
        value = JSON.parse(localStorage.getItem(key) ?? "null") ?? empty;
      } catch {
        value = empty;
      }
    }
    return value as T;
  }

  function write(next: T) {
    value = next;
    for (const listener of listeners) listener();

    // Длинный текст не сохраняем на каждое нажатие клавиши.
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Место закончилось: продолжаем работать без сохранения.
      }
    }, 200);
  }

  function subscribe(listener: () => void) {
    // Другая вкладка могла изменить данные: перечитываем их, а не затираем своими.
    function reload(event: StorageEvent) {
      if (event.key !== key) return;
      value = undefined;
      listener();
    }

    listeners.add(listener);
    addEventListener("storage", reload);
    return () => {
      listeners.delete(listener);
      removeEventListener("storage", reload);
    };
  }

  function useStore() {
    return useSyncExternalStore(subscribe, read, () => empty);
  }

  return { read, write, useStore };
}

const drafts = createStore<string>("suhoy-ostatok:draft", "");
const meetings = createStore<Meeting[]>("suhoy-ostatok:meetings", []);

export const useDraft = drafts.useStore;
export const saveDraft = drafts.write;
export const useMeetings = meetings.useStore;

export function addMeeting(transcript: string, result: MeetingSummary): Meeting {
  const meeting = { id: Date.now(), transcript, result, done: [] };
  meetings.write([meeting, ...meetings.read()].slice(0, MAX_MEETINGS));
  return meeting;
}

export function removeMeeting(id: number) {
  meetings.write(meetings.read().filter((meeting) => meeting.id !== id));
}

export function toggleTask(id: number, task: number) {
  meetings.write(
    meetings.read().map((meeting) => {
      if (meeting.id !== id) return meeting;
      const done = meeting.done.includes(task)
        ? meeting.done.filter((other) => other !== task)
        : [...meeting.done, task];
      return { ...meeting, done };
    }),
  );
}
