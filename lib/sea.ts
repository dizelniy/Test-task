/** Сколько отрезков в линии прибоя. */
export const POINTS = 96;

/** Сколько кругов на воде видно одновременно. */
export const MAX_RINGS = 5;

export type Side = "sand" | "sea";
export type Box = { left: number; top: number; right: number; bottom: number };

type Ring = { x: number; y: number; age: number; force: number };

/**
 * Море без рисования: где сейчас линия прибоя, какой песок мокрый и куда бросили камешек.
 *
 * На широком экране песок слева, а вода справа, на узком песок сверху, а вода снизу.
 * Одну и ту же линию берут и картинка (lib/sea-painter.ts), и обрезка текста (clip).
 */
export class Sea {
  width = 0;
  height = 0;
  isWide = true;
  time = 12;
  /** В системе отключены анимации: вода стоит на месте. */
  still = false;

  /** Расстояние до воды от левого края экрана, а на узком экране — от верхнего. */
  readonly edge = new Float32Array(POINTS + 1);
  /** Докуда вода недавно доходила. Песок между этой линией и водой ещё мокрый. */
  readonly wet = new Float32Array(POINTS + 1).fill(Infinity);
  rings: Ring[] = [];
  /** Под этим местом вода темнее и спокойнее, чтобы на ней читался текст. */
  calm: Box | null = null;

  private goal: () => number = () => 1.2;
  /** Цель, какой она была в прошлом кадре. */
  private target = 1.2;
  /** Насколько вода ещё не дошла до цели. */
  private lag = 0;
  private speed = 1;
  /** Волна, которая накатила на берег и откатывается назад. */
  private swash = 0;
  private swashSpeed = 0;
  private listeners = new Set<() => void>();

  /** Где вода в среднем: доля ширины экрана, а на узком — высоты. */
  get position() {
    return this.target + this.lag + this.swash;
  }

  get isMoving() {
    return Math.abs(this.lag) > 0.002 || Math.abs(this.swash) > 0.0005 || this.rings.length > 0;
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.isWide = width >= 960;
    this.wet.fill(Infinity);
  }

  /**
   * Ведёт воду к новому месту. Цель — функция, потому что берег привязан к вёрстке:
   * страницу прокрутили или растянули, и вода сдвинулась вместе с ней.
   */
  moveTo(goal: () => number, seconds: number) {
    const from = this.target;
    this.goal = goal;
    this.target = goal();
    this.lag += from - this.target;
    this.speed = 1 / seconds;
  }

  /** Накатывает волну на берег. */
  surge(force: number) {
    if (!this.still) this.swashSpeed -= force;
  }

  /** Пускает круг по воде. */
  touch(x: number, y: number, force: number) {
    if (this.still || !this.isWater(x, y)) return;
    this.rings = [...this.rings, { x, y, force, age: 0 }].slice(-MAX_RINGS);
  }

  step(seconds: number) {
    this.target = this.goal();
    if (this.still) {
      this.lag = 0;
      this.swash = 0;
    } else {
      this.time += seconds;
      this.lag *= Math.exp(-seconds * this.speed);
      this.swashSpeed -= (this.swash * 14 + this.swashSpeed * 3.4) * seconds;
      this.swash += this.swashSpeed * seconds;
      for (const ring of this.rings) ring.age += seconds;
      this.rings = this.rings.filter((ring) => ring.age < 2.6);
    }

    this.trace();

    // На узком экране берег едет вместе со страницей, поэтому мокрый след там короче.
    const drying = this.still ? 1 : 1 - Math.exp(-seconds * (this.isWide ? 0.4 : 3));
    this.edge.forEach((edge, i) => {
      this.wet[i] = edge < this.wet[i] ? edge : this.wet[i] + (edge - this.wet[i]) * drying;
    });

    this.listeners.forEach((listener) => listener());
  }

  onFrame(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  isWater(x: number, y: number) {
    const [across, along, length] = this.isWide ? [x, y, this.height] : [y, x, this.width];
    const i = Math.round((along / length) * POINTS);
    return across > this.edge[Math.min(POINTS, Math.max(0, i))];
  }

  /**
   * Значение clip-path, которое оставляет от блока только часть на песке или только часть в воде.
   * Когда блок целиком на своей стороне, обрезать нечего.
   */
  clip(box: Box, side: Side) {
    const [near, far] = this.isWide ? [box.left, box.right] : [box.top, box.bottom];
    const [from, to] = this.isWide ? [box.top, box.bottom] : [box.left, box.right];
    const length = this.isWide ? this.height : this.width;

    const first = Math.min(POINTS, Math.max(0, Math.floor((from / length) * POINTS)));
    const last = Math.min(POINTS, Math.max(0, Math.ceil((to / length) * POINTS)));
    const line = this.edge.subarray(first, last + 1);
    const nearest = Math.min(...line);
    const farthest = Math.max(...line);

    const [isWhole, isGone] =
      side === "sand" ? [nearest >= far, farthest <= near] : [farthest <= near, nearest >= far];
    if (isWhole) return "none";
    if (isGone) return "inset(100%)";

    const points = [...line].map((edge, i) => [edge, ((first + i) / POINTS) * length]);
    // Край блока может быть за экраном: там линию просто продолжаем.
    points[0][1] = Math.min(points[0][1], from);
    points[points.length - 1][1] = Math.max(points[points.length - 1][1], to);
    const back = side === "sand" ? near - 10 : far + 10;
    points.push([back, points[points.length - 1][1]], [back, points[0][1]]);

    const place = ([across, along]: number[]) => {
      const x = `${(across - near).toFixed(1)}px`;
      const y = `${(along - from).toFixed(1)}px`;
      return this.isWide ? `${x} ${y}` : `${y} ${x}`;
    };
    return `polygon(${points.map(place).join(", ")})`;
  }

  /** Считает линию прибоя: крупные бухты, волны поменьше и медленное дыхание моря. */
  private trace() {
    const { time } = this;
    const length = this.isWide ? this.width : this.height;
    const unit = this.unit;
    const middle = this.position * length;

    for (let i = 0; i <= POINTS; i++) {
      const at = ((i / POINTS) * (this.isWide ? this.height : this.width)) / unit;
      const bend =
        0.12 * (noise(at * 2.3, time * 0.11) - 0.5) +
        0.04 * (noise(at * 7 + 9, time * 0.2) - 0.5) +
        0.012 * (noise(at * 23, time * 0.35) - 0.5) +
        0.006 * Math.sin(time * 0.6 + at * 2);
      this.edge[i] = middle + bend * unit;
    }
  }

  /** Размер волн. От него зависит и линия прибоя, и рисунок воды. */
  get unit() {
    return this.isWide ? this.height : this.width * 1.5;
  }
}

/** Гладкий шум: соседние точки отличаются мало, а повторов не видно. */
function noise(x: number, y: number) {
  const column = Math.floor(x);
  const row = Math.floor(y);
  const u = smooth(x - column);
  const v = smooth(y - row);
  const top = mix(random(column, row), random(column + 1, row), u);
  const bottom = mix(random(column, row + 1), random(column + 1, row + 1), u);
  return mix(top, bottom, v);
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

function random(x: number, y: number) {
  const value = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

/** Одно море на всю страницу: его рисует SeaCanvas, а двигают разные экраны. */
export const sea = new Sea();
