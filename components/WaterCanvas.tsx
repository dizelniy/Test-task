"use client";

import { useEffect, useRef } from "react";
import { floats } from "@/lib/floats";
import { prefersReducedMotion } from "@/lib/motion";
import { water } from "@/lib/water";
import styles from "./WaterCanvas.module.css";

/** Рисует воду и слова в ней. Физика воды живёт в lib/water.ts, слов — в lib/floats.ts. */
export function WaterCanvas() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current!;
    const context = element.getContext("2d")!;
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-display");
    let frame = 0;
    let last = performance.now();

    floats.measure = (text, size) => {
      context.font = `${size}px ${font}`;
      return context.measureText(text).width;
    };

    function resize() {
      const scale = Math.min(devicePixelRatio, 2);
      water.resize(innerWidth, innerHeight);
      water.still = prefersReducedMotion();
      element.width = innerWidth * scale;
      element.height = innerHeight * scale;
      context.setTransform(scale, 0, 0, scale, 0, 0);
    }

    function loop(now: number) {
      // Следующий кадр заказываем сразу: ошибка в одном кадре не должна остановить воду.
      frame = requestAnimationFrame(loop);
      const seconds = Math.min((now - last) / 1000, 0.05);
      last = now;
      water.step(seconds);
      if (water.still) floats.settle();
      else floats.step(seconds, water);
      draw(context, font);
      water.notify();
    }

    // Курсор ведёт за собой воду: чем ближе к поверхности и чем быстрее, тем сильнее.
    function stir(event: PointerEvent) {
      const { clientX: x, clientY: y } = event;
      const speed = Math.hypot(event.movementX, event.movementY);
      const closeness = Math.max(0, 1 - Math.abs(y - water.surfaceAt(x)) / 180);
      const direction = event.movementY < 0 ? -1 : 1;
      if (closeness > 0) water.push(x, direction * closeness * Math.min(speed, 40) * 0.22);

      floats.push(x, y, Math.min(speed, 40) * 9);
      if (y > water.level + 20 && speed > 6 && Math.random() < 0.3) water.bubble(x, y);
    }

    function poke(event: PointerEvent) {
      const isDry = (event.target as Element).closest("[data-dry], button, a, label, input, dialog");
      if (isDry || event.clientY < water.level - 160) return;
      water.splash(event.clientX, 26);
      floats.push(event.clientX, event.clientY, 700);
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

function draw(context: CanvasRenderingContext2D, font: string) {
  const { width, height, level } = water;
  context.clearRect(0, 0, width, height);

  // Две дальние волны светлее и чуть отстают, поэтому у воды появляется глубина.
  context.fillStyle = "rgb(140 196 255 / 0.55)";
  fillBelow(context, (x) => level - 20 + (water.surfaceAt(x + 160) - level) * -0.9);
  context.fillStyle = "rgb(64 140 250 / 0.7)";
  fillBelow(context, (x) => level - 9 + (water.surfaceAt(x + 70) - level) * 0.8);

  // Уже на глубине 32 пикселей вода плотная: белый текст на ней должен легко читаться.
  const bottom = Math.max(height, level + 400);
  const depth = context.createLinearGradient(0, level, 0, bottom);
  depth.addColorStop(0, "rgb(20 92 226 / 0.86)");
  depth.addColorStop(32 / (bottom - level), "rgb(18 84 216 / 0.97)");
  depth.addColorStop(1, "rgb(10 38 146)");
  context.fillStyle = depth;
  fillBelow(context, (x) => water.surfaceAt(x));

  drawLight(context);

  context.fillStyle = "rgb(255 255 255 / 0.2)";
  for (const bubble of water.bubbles) {
    circle(context, bubble.x + Math.sin(water.time * 3 + bubble.phase) * 5, bubble.y, bubble.radius);
  }

  context.textAlign = "center";
  context.textBaseline = "middle";
  for (const word of floats.items) {
    context.save();
    context.translate(word.x, word.y);
    context.rotate(word.angle);
    context.font = `${word.size}px ${font}`;
    // Сухое слово тёмное, под водой оно светлеет.
    context.fillStyle = word.isWet ? "rgb(150 192 255)" : "rgb(14 28 84)";
    context.fillText(word.text, 0, 0);
    context.restore();
  }

  context.fillStyle = "rgb(26 98 230)";
  for (const drop of water.drops) circle(context, drop.x, drop.y, drop.radius);
}

/** Лучи солнца, которые медленно ходят в толще воды. */
function drawLight(context: CanvasRenderingContext2D) {
  const { width, height, level, time } = water;
  if (height - level < 200) return;

  const light = context.createLinearGradient(0, level, 0, level + (height - level) * 0.8);
  light.addColorStop(0, "rgb(160 205 255 / 0.12)");
  light.addColorStop(1, "rgb(160 205 255 / 0)");
  context.fillStyle = light;

  for (let i = 0; i < 4; i++) {
    const x = width * (0.08 + i * 0.27) + Math.sin(time * 0.22 + i * 2) * 50;
    const beam = 60 + (i % 3) * 45;
    const slant = 190 + Math.sin(time * 0.17 + i) * 40;
    context.beginPath();
    context.moveTo(x, water.surfaceAt(x));
    context.lineTo(x + beam, water.surfaceAt(x + beam));
    context.lineTo(x + beam * 2.4 - slant, height);
    context.lineTo(x - slant, height);
    context.closePath();
    context.fill();
  }
}

function fillBelow(context: CanvasRenderingContext2D, surface: (x: number) => number) {
  const { width, height } = water;
  context.beginPath();
  context.moveTo(0, height);
  for (let x = 0; x <= width + 8; x += 8) context.lineTo(x, surface(x));
  context.lineTo(width, height);
  context.closePath();
  context.fill();
}

function circle(context: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  context.beginPath();
  context.arc(x, y, radius, 0, Math.PI * 2);
  context.fill();
}
