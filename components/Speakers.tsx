import { useState } from "react";
import type { Speaker } from "@/lib/speakers";
import styles from "./Speakers.module.css";

type Props = {
  speakers: Speaker[];
  onRename: (from: string, to: string) => void;
};

/** Кто говорил. Имя можно вписать или исправить, и оно поменяется во всей встрече. */
export function Speakers({ speakers, onRename }: Props) {
  const [editing, setEditing] = useState<string | null>(null);

  function save(from: string, value: string) {
    const name = value.trim();
    if (name && name !== from) onRename(from, name);
    setEditing(null);
  }

  return (
    <section className={styles.panel} aria-label="Кто говорил">
      <ul className={styles.list}>
        {speakers.map(({ name, isUnknown }) => (
          <li key={name}>
            {editing === name ? (
              <input
                autoFocus
                className={styles.input}
                aria-label={`Как зовут: ${name}`}
                placeholder="Имя"
                maxLength={40}
                defaultValue={isUnknown ? "" : name}
                onFocus={(event) => event.target.select()}
                onBlur={(event) => save(name, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") event.currentTarget.blur();
                  if (event.key === "Escape") setEditing(null);
                }}
              />
            ) : (
              <button
                type="button"
                className={styles.name}
                data-unknown={isUnknown}
                aria-label={`${name}: изменить имя`}
                onClick={() => setEditing(name)}
              >
                {name}
              </button>
            )}
          </li>
        ))}
      </ul>
      {speakers.some((speaker) => speaker.isUnknown) && (
        <p className={styles.hint}>Впишите имена, и они появятся в тексте и у задач.</p>
      )}
    </section>
  );
}
