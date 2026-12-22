import { useSyncExternalStore } from "react";
import type { MeetingSummary, MeetingTask } from "./schema";
import { renameSpeaker } from "./speakers";

export type Task = MeetingTask & {
  id: number;
  isDone: boolean;
};

export type Meeting = {
  /** Время разбора, оно же идентификатор. */
  id: number;
  transcript: string;
  summary: string;
  tasks: Task[];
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
const meetings = createStore<Meeting[]>("suhoy-ostatok:meetings-2", []);

export const useDraft = drafts.useStore;
export const saveDraft = drafts.write;
export const useMeetings = meetings.useStore;

/** Превращает ответ модели во встречу, задачи которой можно отмечать и править. */
export function createMeeting(id: number, transcript: string, result: MeetingSummary): Meeting {
  const tasks = result.tasks.map((task, i) => ({ ...task, id: i, isDone: false }));
  return { id, transcript, summary: result.summary, tasks };
}

export function saveMeeting(meeting: Meeting) {
  meetings.write([meeting, ...meetings.read()].slice(0, MAX_MEETINGS));
}

export function removeMeeting(id: number) {
  meetings.write(meetings.read().filter((meeting) => meeting.id !== id));
}

/** Меняет задачи встречи. Все правки списка проходят через эту функцию. */
export function changeTasks(meetingId: number, change: (tasks: Task[]) => Task[]) {
  changeMeeting(meetingId, (meeting) => ({ ...meeting, tasks: change(meeting.tasks) }));
}

/** Подписывает говорящего: имя меняется в расшифровке и у его задач. */
export function nameSpeaker(meetingId: number, from: string, to: string) {
  changeMeeting(meetingId, (meeting) => renameSpeaker(meeting, from, to));
}

function changeMeeting(id: number, change: (meeting: Meeting) => Meeting) {
  meetings.write(
    meetings.read().map((meeting) => (meeting.id === id ? change(meeting) : meeting)),
  );
}
