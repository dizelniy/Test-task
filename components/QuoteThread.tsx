import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import styles from "./QuoteThread.module.css";

/** Нить от задачи к фразе, из которой она взята. */
export function QuoteThread({ task }: { task: number }) {
  const thread = useRef<SVGSVGElement>(null);
  const path = useRef<SVGPathElement>(null);
  const knot = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const isStill = prefersReducedMotion();
    const start = performance.now();
    let frame = 0;

    function follow(now: number) {
      const quote = document.getElementById(`task-quote-${task}`);
      const source = document.getElementById(`quote-${task}`);
      const text = document.getElementById("transcript-scroll");

      // Пока задачу правят, цитаты на экране нет, и нить прячется.
      if (thread.current) thread.current.style.visibility = quote && source ? "" : "hidden";

      if (path.current && knot.current && quote && source && text) {
        const from = quote.getBoundingClientRect();
        const to = source.getBoundingClientRect();
        const window = text.getBoundingClientRect();

        // Если фраза прокручена за край, нить показывает, в какую сторону листать.
        const y2 = Math.min(Math.max(to.top + to.height / 2, window.top + 6), window.bottom - 20);
        const x1 = from.right + 4;
        const y1 = from.top + from.height / 2;
        const x2 = window.left - 12;

        // Нить натягивается и немного дрожит, пока не успокоится.
        const age = (now - start) / 1000;
        const slack = isStill ? 0 : Math.sin(age * 16) * 34 * Math.exp(-age * 3.2);
        const bend = Math.max(40, (x2 - x1) * 0.5);

        path.current.setAttribute(
          "d",
          `M ${x1} ${y1} C ${x1 + bend} ${y1 + slack}, ${x2 - bend} ${y2 - slack}, ${x2} ${y2}`,
        );
        knot.current.setAttribute("cx", String(x2));
        knot.current.setAttribute("cy", String(y2));
      }
      frame = requestAnimationFrame(follow);
    }

    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [task]);

  return (
    <svg ref={thread} className={styles.thread} aria-hidden="true">
      <path ref={path} pathLength={1} className={styles.line} />
      <circle ref={knot} r={5} className={styles.knot} />
    </svg>
  );
}
