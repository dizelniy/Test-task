"use client";

import { useLayoutEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { sea } from "@/lib/sea";
import { createPainter } from "@/lib/sea-painter";
import styles from "./SeaCanvas.module.css";

/** Вода мягкая, поэтому рисуем её чуть мельче экрана: глаз не заметит, а видеокарте легче. */
const DETAIL = 0.8;

/** Море на весь экран. Где ему быть, решает lib/sea.ts, а как выглядеть — lib/sea-painter.ts. */
export function SeaCanvas() {
  const place = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const { canvas, paint } = createPainter();
    place.current!.replaceChildren(canvas);
    let frame = 0;
    let last = performance.now();
    let detail = DETAIL;
    let pace = 16;
    let shown = "";

    function resize() {
      sea.still = prefersReducedMotion();
      sea.resize(innerWidth, innerHeight);
      shown = "";
    }

    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      const gap = now - last;
      // Спокойному морю хватает 30 кадров в секунду, так меньше тратится батарея.
      if (!sea.isMoving && gap < 30) return;
      last = now;
      sea.step(Math.min(gap / 1000, 0.25));

      if (sea.still) {
        // Неподвижную картинку рисуем чётко и только когда что-то изменилось.
        const view = `${sea.position.toFixed(4)} ${sea.calm?.top} ${sea.calm?.left} ${sea.calm?.right}`;
        if (view !== shown) paint(sea, Math.min(devicePixelRatio, 2));
        shown = view;
        return;
      }

      // Если компьютер не успевает, рисуем мельче: плавность важнее чёткости.
      pace += (Math.min(gap, 200) - pace) * 0.05;
      if (pace > 45 && detail > 0.35) {
        detail *= 0.75;
        pace = 30;
      }
      paint(sea, Math.min(devicePixelRatio, 1.5) * detail);
    }

    // Курсор оставляет на воде след, а от нажатия расходится круг.
    let trail = 0;
    function stir({ clientX, clientY, movementX, movementY }: PointerEvent) {
      trail += Math.hypot(movementX, movementY);
      if (trail < 90) return;
      trail = 0;
      sea.touch(clientX, clientY, 0.35);
    }

    function poke({ clientX, clientY, target }: PointerEvent) {
      if ((target as Element).closest("button, a, label, input, textarea, form, dialog")) return;
      sea.touch(clientX, clientY, 1);
    }

    resize();
    frame = requestAnimationFrame(loop);
    addEventListener("resize", resize);
    addEventListener("pointermove", stir, { passive: true });
    addEventListener("pointerdown", poke, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", resize);
      removeEventListener("pointermove", stir);
      removeEventListener("pointerdown", poke);
    };
  }, []);

  return <div ref={place} className={styles.sea} aria-hidden="true" />;
}
