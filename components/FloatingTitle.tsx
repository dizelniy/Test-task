import { useEffect, useRef } from "react";
import { water } from "@/lib/water";
import styles from "./FloatingTitle.module.css";

const WORDS = ["Сухой", "остаток"];

type Props = {
  /** Сколько воды в тексте: от 0 (поле пустое) до 1 (очень длинная встреча). */
  fullness: number;
};

/** Название, буквы которого плавают. Уровень воды в нём зависит от длины текста. */
export function FloatingTitle({ fullness }: Props) {
  const lastWord = useRef<HTMLSpanElement>(null);
  const letters = useRef<HTMLSpanElement[]>([]);
  const depth = useRef(fullness);

  useEffect(() => {
    depth.current = fullness;
    updateLevel(lastWord.current!, fullness, 0.35);
  }, [fullness]);

  useEffect(() => {
    let centers: number[] = [];

    function measure() {
      // Шрифты могут загрузиться, когда название уже убрали с экрана.
      if (!lastWord.current) return;

      // offsetLeft не учитывает transform, поэтому качание не сбивает измерения.
      centers = letters.current.map((letter) => {
        const parent = letter.offsetParent!.getBoundingClientRect();
        return parent.left + letter.offsetLeft + letter.offsetWidth / 2;
      });
      updateLevel(lastWord.current, depth.current, 0.2);
    }

    measure();
    document.fonts.ready.then(measure);
    addEventListener("resize", measure);
    addEventListener("scroll", measure, { passive: true });

    const stop = water.onFrame(() => {
      if (water.still) return;
      letters.current.forEach((letter, i) => {
        const x = centers[i];
        const lift = water.surfaceAt(x) - water.level - depth.current * 14;
        const tilt = Math.atan(water.slopeAt(x)) * 0.7;
        letter.style.transform = `translateY(${lift.toFixed(2)}px) rotate(${tilt.toFixed(4)}rad)`;
      });
    });

    return () => {
      stop();
      removeEventListener("resize", measure);
      removeEventListener("scroll", measure);
    };
  }, []);

  return (
    <h1 className={styles.title} aria-label={WORDS.join(" ")}>
      {WORDS.map((word, w) => (
        <span
          key={word}
          ref={w === WORDS.length - 1 ? lastWord : undefined}
          className={styles.word}
          aria-hidden="true"
        >
          {[...word].map((letter, i) => (
            <span
              key={i}
              ref={(element) => {
                if (element) letters.current[w * WORDS[0].length + i] = element;
              }}
              className={styles.letter}
            >
              {letter}
            </span>
          ))}
        </span>
      ))}
    </h1>
  );
}

/** Пустое поле — вода у ног букв, длинная встреча — почти по макушку. */
function updateLevel(word: HTMLElement, fullness: number, seconds: number) {
  const { top, height } = word.getBoundingClientRect();
  water.moveTo(top + height * (0.74 - fullness * 0.42), seconds);
}
