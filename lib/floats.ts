import type { Water } from "./water";

export type Area = { left: number; top: number; width: number; height: number };

type Float = {
  text: string;
  size: number;
  width: number;
  /** Место, к которому слово возвращается, если его толкнули. */
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  phase: number;
  isWet: boolean;
};

const GRAVITY = 1700;
const SIZES = [34, 29, 25, 22, 20];
const ROW = 56;

/**
 * Слова-паразиты, которые плавают в воде: падают сверху, всплывают на своё место,
 * разбегаются от курсора и утекают в слив. Рисует их components/WaterCanvas.tsx.
 */
export class Floats {
  items: Float[] = [];
  /** Измеряет ширину слова. Её задаёт холст, потому что только он знает шрифт. */
  measure: (text: string, size: number) => number = (text, size) => text.length * size * 0.7;

  private words: string[] = [];
  private area: Area | null = null;
  private isDraining = false;

  /** Кладёт слова в указанную часть воды. Частые слова должны идти первыми: они будут крупнее. */
  fill(words: string[], area: Area) {
    this.words = words;
    this.area = area;
    this.isDraining = false;
    this.arrange();
  }

  /** Открывает слив: слова закручиваются и уходят вниз. */
  drain() {
    this.isDraining = true;
  }

  /** Отталкивает слова от курсора. */
  push(x: number, y: number, force: number) {
    for (const item of this.items) {
      const dx = item.x - x;
      const dy = item.y - y;
      const distance = Math.hypot(dx / 1.6, dy) || 1;
      if (distance > 90) continue;
      const kick = (1 - distance / 90) * force;
      item.vx += (dx / distance) * kick;
      item.vy += (dy / distance) * kick;
      item.spin += (dx > 0 ? 1 : -1) * kick * 0.006;
    }
  }

  step(seconds: number, water: Water) {
    const drainX = water.width * 0.5;
    const drainY = water.height + 120;

    for (const item of this.items) {
      const surface = water.surfaceAt(item.x);
      const isUnderwater = item.y > surface;

      if (this.isDraining) {
        // К сливу слова несутся по спирали: их тянет вниз и одновременно вбок.
        const dx = drainX - item.x;
        const dy = drainY - item.y;
        const distance = Math.hypot(dx, dy) || 1;
        item.vx += ((dx / distance) * 1500 - (dy / distance) * 900) * seconds;
        item.vy += ((dy / distance) * 1500 + (dx / distance) * 900) * seconds;
        item.spin += 6 * seconds;
      } else if (!isUnderwater) {
        item.vy += GRAVITY * seconds;
      } else {
        const sway = Math.sin(water.time * 0.9 + item.phase);
        item.vx += ((item.homeX - item.x) * 7 + sway * 26) * seconds;
        item.vy += ((item.homeY - item.y) * 9 + Math.cos(water.time * 1.2 + item.phase) * 34) * seconds;
        item.spin += (sway * 0.07 - item.angle) * 6 * seconds;
      }

      if (isUnderwater && !item.isWet && !this.isDraining) {
        water.splash(item.x, item.size * 0.9);
        item.vy *= 0.2;
      }
      item.isWet = isUnderwater;

      const drag = Math.exp(-(isUnderwater ? 2.4 : 0.2) * seconds);
      item.vx *= drag;
      item.vy *= drag;
      item.spin *= drag;
      item.x += item.vx * seconds;
      item.y += item.vy * seconds;
      item.angle += item.spin * seconds;
    }

    this.items = this.items.filter((item) => item.y < water.height + 100);
  }

  /** Если анимации выключены, слова просто стоят на местах. */
  settle() {
    if (this.isDraining) this.items = [];
    for (const item of this.items) {
      Object.assign(item, {
        x: item.homeX,
        y: item.homeY,
        angle: Math.sin(item.phase) * 0.06,
        isWet: true,
      });
    }
  }

  /** Раскладывает слова рядами по всей высоте. Лишние не помещаются и не показываются. */
  private arrange() {
    if (!this.area) return;
    const { left, top, width, height } = this.area;
    const old = new Map(this.items.map((item) => [item.text, item]));
    const places: { text: string; size: number; width: number; x: number; y: number }[] = [];
    let x = 0;
    let y = 0;

    this.words.forEach((text, i) => {
      const size = SIZES[Math.min(i, SIZES.length - 1)];
      const wordWidth = this.measure(text, size);
      if (x > 0 && x + wordWidth > width) {
        x = (i * 53) % 60;
        y += ROW;
      }
      if (x + wordWidth > width || y + size > height) return;
      places.push({ text, size, width: wordWidth, x, y });
      // Неровные отступы, чтобы ряды не были похожи на строки текста.
      x += wordWidth + 26 + ((i * 37) % 44);
    });

    const bottom = (places.at(-1)?.y ?? 0) + ROW;
    const stretch = Math.min(2, Math.max(1, height / bottom));

    this.items = places.map((place, i) => {
      const homeX = left + place.x + place.width / 2;
      const homeY = top + place.y * stretch + place.size / 2 + ((i * 29) % 18);
      const same = old.get(place.text);
      if (same) return Object.assign(same, { size: place.size, width: place.width, homeX, homeY });

      return {
        text: place.text,
        size: place.size,
        width: place.width,
        homeX,
        homeY,
        x: homeX,
        y: -60 - i * 70, // падают с высоты друг за другом
        vx: 0,
        vy: 0,
        angle: ((i % 5) - 2) * 0.12,
        spin: 0,
        phase: i * 1.7,
        isWet: false,
      };
    });
  }
}

export const floats = new Floats();
