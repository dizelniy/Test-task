import { useSyncExternalStore } from "react";

/**
 * Открытая встреча записана в адресе страницы: #1766400000000.
 * Поэтому работают кнопка «Назад» и обновление страницы.
 */
export function useOpenMeetingId() {
  return useSyncExternalStore(subscribe, read, () => null);
}

function subscribe(listener: () => void) {
  addEventListener("hashchange", listener);
  return () => removeEventListener("hashchange", listener);
}

function read() {
  return Number(location.hash.slice(1)) || null;
}

export function openMeeting(id: number) {
  location.hash = String(id);
}

export function closeMeeting() {
  location.hash = "";
}
