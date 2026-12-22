import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import styles from "./QuoteThread.module.css";

/** Нить от задачи к фразе, из которой она взята. */
export function QuoteThread({ task }: { task: number }) {
  const path = useRef<SVGPathElement>(null);
  const knot = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const isStill = prefersReducedMotion();
    const start = performance.now();
    let frame = 0;

    function follow(now: number) {
      const number = document.getElementById(`task-number-${task}`);
      const quote = document.getElementById(`quote-number-${task}`);
      const text = document.getElementById("transcript-scroll");

      if (number && quote && text) {
        const from = number.getBoundingClientRect();
        const to = quote.getBoundingClientRect();
        const window = text.getBoundingClientRect();

        // Если фраза прокручена за край, нить показывает, в какую сторону листать.
        const y2 = Math.min(Math.max(to.top + to.height / 2, window.top + 6), window.bottom - 20);
        const x1 = from.left - 4;
        const y1 = from.top + from.height / 2;
        const x2 = to.right + 3;

        // Нить натягивается и немного дрожит, пока не успокоится.
        const age = (now - start) / 1000;
        const slack = isStill ? 0 : Math.sin(age * 16) * 34 * Math.exp(-age * 3.2);
        const bend = Math.max(40, (x1 - x2) * 0.5);

        path.current!.setAttribute(
          "d",
          `M ${x1} ${y1} C ${x1 - bend} ${y1 + slack}, ${x2 + bend} ${y2 - slack}, ${x2} ${y2}`,
        );
        knot.current!.setAttribute("cx", String(x2));
        knot.current!.setAttribute("cy", String(y2));
      }
      frame = requestAnimationFrame(follow);
    }

    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [task]);

  return (
    <svg className={styles.thread} aria-hidden="true">
      <path ref={path} pathLength={1} className={styles.line} />
      <circle ref={knot} r={5} className={styles.knot} />
    </svg>
  );
}
