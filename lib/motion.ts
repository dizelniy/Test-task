import { flushSync } from "react-dom";

export function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Меняет состояние так, что задачи переезжают на новые места, а не перепрыгивают. */
export function withTransition(update: () => void) {
  if (!document.startViewTransition || prefersReducedMotion()) update();
  else document.startViewTransition(() => flushSync(update));
}
