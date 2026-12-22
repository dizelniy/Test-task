import styles from "./Residue.module.css";

const AGREEMENTS = ["Выпускаем в пятницу", "Аня готовит макет", "Борис проверяет форму"];

/** Пример того, что останется. Договорённости тяжелее воды, поэтому лежат на дне. */
export function Residue() {
  return (
    <div className={styles.residue} aria-hidden="true">
      {AGREEMENTS.map((text) => (
        <span key={text} className={styles.stone}>
          {text}
        </span>
      ))}
    </div>
  );
}
