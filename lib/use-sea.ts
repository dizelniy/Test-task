import { useLayoutEffect, useRef } from "react";
import { sea, type Box, type Side } from "./sea";

// Здесь везде layout-эффекты: они срабатывают до следующего кадра, и вода не успевает
// спросить место у блока, которого на странице уже нет.

/** Ведёт берег за вёрсткой: goal возвращает место воды в пикселях от начала экрана. */
export function useShoreline(goal: () => number, seconds: number, key: unknown = null) {
  const latest = useRef(goal);
  useLayoutEffect(() => {
    latest.current = goal;
  });

  useLayoutEffect(() => {
    const length = () => (sea.isWide ? sea.width : sea.height) || 1;
    let last = 0;
    sea.moveTo(() => (last = latest.current() / length() || last), seconds);
  }, [seconds, key]);
}

/**
 * Прячет часть блока на чужой стороне берега: текст на песке заливает вода, а текст в воде
 * не виден на песке.
 */
export function useShoreClip<T extends HTMLElement>(side: Side) {
  const ref = useRef<T>(null);

  useLayoutEffect(
    () =>
      sea.onFrame(() => {
        const element = ref.current;
        if (element) element.style.clipPath = sea.clip(element.getBoundingClientRect(), side);
      }),
    [side],
  );

  return ref;
}

/** Успокаивает воду под белым текстом, чтобы его было легко читать. */
export function useCalmWater(place: () => Box | null) {
  const latest = useRef(place);
  useLayoutEffect(() => {
    latest.current = place;
  });

  useLayoutEffect(() => {
    const stop = sea.onFrame(() => {
      sea.calm = latest.current();
    });
    return () => {
      stop();
      sea.calm = null;
    };
  }, []);
}
