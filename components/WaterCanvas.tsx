"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion";
import { water } from "@/lib/water";
import styles from "./WaterCanvas.module.css";

/** Рисует воду поверх названия и под листом с текстом. Вся физика живёт в lib/water.ts. */
export function WaterCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    let frame = 0;
    let last = performance.now();

    function resize() {
      const scale = Math.min(devicePixelRatio, 2);
      water.resize(innerWidth, innerHeight);
      water.still = prefersReducedMotion();
      element.width = innerWidth * scale;
      element.height = innerHeight * scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
    }

    function loop(now: number) {
      water.step((now - last) / 1000);
      last = now;
      draw(context);
      water.notify();
      frame = requestAnimationFrame(loop);
    }

    // Курсор ведёт за собой воду: чем ближе к поверхности и чем быстрее, тем сильнее.
    function stir(event: PointerEvent) {
      const depth = Math.abs(event.clientY - water.surfaceAt(event.clientX));
      const speed = Math.hypot(event.movementX, event.movementY);
      const closeness = Math.max(0, 1 - depth / 180);
      const direction = event.movementY < 0 ? -1 : 1;
      if (closeness > 0) water.push(event.clientX, direction * closeness * Math.min(speed, 40) * 0.22);

      const isUnderwater = event.clientY > water.level + 20;
      if (isUnderwater && speed > 6 && Math.random() < 0.3) water.bubble(event.clientX, event.clientY);
    }

    function poke(event: PointerEvent) {
      const isDry = (event.target as Element).closest("[data-dry], button, a, label, input");
      if (!isDry && event.clientY > water.level - 160) water.splash(event.clientX, 26);
    }

    resize();
    // При первом открытии вода поднимается со дна.
    if (water.level === 0) water.level = innerHeight;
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

  return <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />;
}

function draw(context: CanvasRenderingContext2D) {
  const { width, height } = water;
  context.clearRect(0, 0, width, height);

  // Дальняя волна светлее и чуть отстаёт, поэтому у воды появляется глубина.
  context.fillStyle = "rgb(30 160 122 / 0.45)";
  trace(context, (x) => water.level - 9 + (water.surfaceAt(x + 90) - water.level) * -0.7);
  context.fill();

  const depth = context.createLinearGradient(0, water.level, 0, Math.max(height, water.level + 300));
  depth.addColorStop(0, "rgb(10 108 80 / 0.88)");
  depth.addColorStop(0.35, "rgb(9 92 69 / 0.97)");
  depth.addColorStop(1, "rgb(7 70 53)");
  context.fillStyle = depth;
  trace(context, (x) => water.surfaceAt(x));
  context.fill();

  context.fillStyle = "rgb(255 255 255 / 0.16)";
  for (const bubble of water.bubbles) {
    circle(context, bubble.x + Math.sin(water.time * 3 + bubble.phase) * 5, bubble.y, bubble.radius);
  }

  context.fillStyle = "rgb(14 116 87)";
  for (const drop of water.drops) circle(context, drop.x, drop.y, drop.radius);
}

function trace(context: CanvasRenderingContext2D, surface: (x: number) => number) {
  const { width, height } = water;
  context.beginPath();
  context.moveTo(0, height);
  for (let x = 0; x <= width + 8; x += 8) context.lineTo(x, surface(x));
  context.lineTo(width, height);
  context.closePath();
}

function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}
