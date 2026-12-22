/**
 * Вода на странице: физика без рисования.
 *
 * Поверхность — это ряд столбиков, каждый на своей пружинке. Толкнули один,
 * он тянет соседей, и по воде расходится волна. Рисует воду components/WaterCanvas.tsx.
 */

const COLUMN_WIDTH = 10;
const STEP = 1 / 60;

const STIFFNESS = 0.012; // как быстро столбик возвращается к уровню
const DAMPING = 0.022; // как быстро затухают волны
const SPREAD = 0.24; // насколько столбик увлекает соседей
const MAX_HEIGHT = 70;
const GRAVITY = 1500;

export type Drop = { x: number; y: number; vx: number; vy: number; radius: number };
export type Bubble = { x: number; y: number; speed: number; radius: number; phase: number };

export class Water {
  width = 1;
  height = 1;
  /** Уровень воды: расстояние от верхнего края окна в пикселях. */
  level = 0;
  /** Высота постоянной зыби. */
  swell = 1;
  /** Поднимаются ли со дна пузыри. */
  bubbling = false;
  /** Человек попросил систему не показывать анимации. */
  still = false;

  time = 0;
  drops: Drop[] = [];
  bubbles: Bubble[] = [];

  private target = 0;
  private seconds = 1;
  private leftover = 0;
  private heights = new Float32Array(2);
  private speeds = new Float32Array(2);
  private listeners = new Set<() => void>();

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;

    // Расстояние между столбиками постоянное, поэтому волны на телефоне и на мониторе одинаковые.
    const columns = Math.max(2, Math.ceil(width / COLUMN_WIDTH));
    if (columns !== this.heights.length) {
      this.heights = new Float32Array(columns);
      this.speeds = new Float32Array(columns);
    }
  }

  /** Плавно меняет уровень. Чем больше секунд, тем медленнее. */
  moveTo(level: number, seconds: number) {
    this.target = level;
    this.seconds = seconds;
  }

  jumpTo(level: number) {
    this.level = level;
    this.target = level;
  }

  surfaceAt(x: number) {
    if (this.still) return this.level;

    const last = this.heights.length - 1;
    const position = (clamp(x, 0, this.width) / this.width) * last;
    const left = Math.floor(position);
    const right = Math.min(left + 1, last);
    const wave = mix(this.heights[left], this.heights[right], position - left);

    return this.level + wave + this.swellAt(x);
  }

  slopeAt(x: number) {
    return (this.surfaceAt(x + 12) - this.surfaceAt(x - 12)) / 24;
  }

  push(x: number, force: number) {
    if (this.still) return;
    const last = this.heights.length - 1;
    const center = Math.round((clamp(x, 0, this.width) / this.width) * last);
    for (let i = -3; i <= 3; i++) {
      const column = center + i;
      if (column >= 0 && column <= last) {
        this.speeds[column] += force * Math.cos((i / 4) * (Math.PI / 2)) * 0.25;
      }
    }
  }

  /** Толчок с брызгами. */
  splash(x: number, force: number) {
    if (this.still) return;
    this.push(x, force);
    const count = Math.min(16, Math.round(force / 3));
    for (let i = 0; i < count; i++) {
      this.drops.push({
        x: x + random(-14, 14),
        y: this.surfaceAt(x) - 4,
        vx: random(-160, 160),
        vy: -random(180, 260 + force * 7),
        radius: random(2, 6),
      });
    }
  }

  /** Капля, которая падает с высоты. */
  drip(x: number, y: number, radius = 6) {
    if (this.still) return;
    this.drops.push({ x, y, vx: 0, vy: 0, radius });
  }

  /** Пузырёк, который всплывает из глубины. */
  bubble(x: number, y: number) {
    if (this.still) return;
    this.bubbles.push({
      x,
      y,
      speed: random(90, 240),
      radius: random(2, 9),
      phase: random(0, 6),
    });
  }

  step(seconds: number) {
    if (this.still) {
      this.level = this.target;
      this.drops = [];
      this.bubbles = [];
      return;
    }

    // Физика считается одинаковыми шагами, поэтому волны не зависят от частоты экрана.
    this.leftover = Math.min(this.leftover + seconds, 0.1);
    while (this.leftover >= STEP - 1e-9) {
      this.leftover -= STEP;
      this.tick();
    }
  }

  onFrame(listener: () => void) {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  notify() {
    for (const listener of this.listeners) listener();
  }

  private swellAt(x: number) {
    return (
      this.swell *
      (5 * Math.sin(x * 0.0055 + this.time * 1.1) + 3 * Math.sin(x * 0.0125 - this.time * 1.7))
    );
  }

  private tick() {
    this.time += STEP;
    this.level += (this.target - this.level) * (1 - Math.exp(-STEP / this.seconds));

    const { heights, speeds } = this;
    const last = heights.length - 1;
    for (let i = 0; i <= last; i++) {
      const left = heights[Math.max(i - 1, 0)];
      const right = heights[Math.min(i + 1, last)];
      speeds[i] += SPREAD * (left + right - 2 * heights[i]) - STIFFNESS * heights[i];
      speeds[i] *= 1 - DAMPING;
    }
    for (let i = 0; i <= last; i++) {
      heights[i] = clamp(heights[i] + speeds[i], -MAX_HEIGHT, MAX_HEIGHT);
    }

    this.drops = this.drops.filter((drop) => {
      drop.vy += GRAVITY * STEP;
      drop.x += drop.vx * STEP;
      drop.y += drop.vy * STEP;
      if (drop.vy < 0 || drop.y < this.surfaceAt(drop.x)) return true;
      this.push(drop.x, drop.radius * 0.9);
      return false;
    });

    if (this.bubbling && Math.random() < 0.35) {
      this.bubble(random(0, this.width), this.height + 20);
    }
    this.bubbles = this.bubbles.filter((bubble) => {
      bubble.y -= bubble.speed * STEP;
      if (bubble.y - bubble.radius > this.surfaceAt(bubble.x)) return true;
      this.push(bubble.x, -bubble.radius * 0.25);
      return false;
    });
  }
}

/** Одна вода на всю страницу: её рисует холст, а толкают кнопки, буквы и задачи. */
export const water = new Water();

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function mix(a: number, b: number, share: number) {
  return a + (b - a) * share;
}

function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}
