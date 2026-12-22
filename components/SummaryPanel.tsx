import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { personToText, summaryToText, withNoun } from "@/lib/format";
import { prefersReducedMotion, withTransition } from "@/lib/motion";
import type { Range } from "@/lib/quotes";
import type { MeetingSummary } from "@/lib/schema";
import { groupByAssignee } from "@/lib/tasks";
import { CopyButton } from "./CopyButton";
import { QuoteThread } from "./QuoteThread";
import { isRealMove, TaskItem } from "./TaskItem";
import styles from "./SummaryPanel.module.css";

type Props = {
  result: MeetingSummary;
  quotes: (Range | null)[];
  done: number[];
  activeTask: number | null;
  /** Результат только что пришёл, его появление стоит показать. */
  isFresh: boolean;
  onActivate: (task: number) => void;
  onToggle: (task: number) => void;
};

export function SummaryPanel(props: Props) {
  const { result, quotes, done, activeTask, isFresh, onActivate, onToggle } = props;
  const [view, setView] = useState<"order" | "people">("order");
  const [isThreadVisible, setIsThreadVisible] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLDivElement>(null);

  // Переводим фокус к результату, чтобы программа чтения с экрана сразу его озвучила.
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  useLayoutEffect(() => {
    if (isFresh && !prefersReducedMotion()) flyFromQuotes(list.current!);
  }, [isFresh]);

  const { summary, tasks } = result;
  const hasPeople = tasks.length > 1 && tasks.some((task) => task.assignee);

  function renderTasks(indexes: number[]) {
    return (
      <ol className={styles.tasks}>
        {indexes.map((i) => (
          <TaskItem
            key={i}
            index={i}
            task={tasks[i]}
            isDone={done.includes(i)}
            isActive={activeTask === i}
            hasQuote={Boolean(quotes[i])}
            showAssignee={view === "order"}
            onHover={() => {
              onActivate(i);
              if (isBesideTranscript()) scrollTranscriptTo(i);
            }}
            onShowQuote={() => {
              onActivate(i);
              if (isBesideTranscript()) scrollTranscriptTo(i);
              else document.getElementById(`quote-${i}`)?.scrollIntoView({ block: "center" });
            }}
            onToggle={() => onToggle(i)}
          />
        ))}
      </ol>
    );
  }

  return (
    <section className={styles.panel} aria-label="Итоги встречи">
      <div className={styles.block} data-fresh={isFresh}>
        <div className={styles.bar}>
          <h2 ref={heading} tabIndex={-1} className={styles.heading}>
            Резюме встречи
          </h2>
          <CopyButton text={summaryToText(result)} label="Скопировать" />
        </div>
        <p className={styles.summary}>{summary}</p>
      </div>

      <div className={styles.block}>
        <div className={styles.bar}>
          <h2 className={styles.heading}>Задачи</h2>
          {hasPeople && (
            <fieldset className={styles.switch}>
              <legend className="visually-hidden">Как показать задачи</legend>
              {(["order", "people"] as const).map((option) => (
                <label key={option} className={styles.option}>
                  <input
                    type="radio"
                    name="view"
                    className="visually-hidden"
                    checked={view === option}
                    onChange={() => withTransition(() => setView(option))}
                  />
                  {option === "order" ? "По порядку" : "По людям"}
                </label>
              ))}
            </fieldset>
          )}
        </div>

        <div
          ref={list}
          onPointerMove={(event) => {
            if (isRealMove(event)) setIsThreadVisible(true);
          }}
          onPointerLeave={() => setIsThreadVisible(false)}
        >
          {tasks.length === 0 && <p className={styles.empty}>На встрече не обсуждали задачи.</p>}

          {view === "order"
            ? renderTasks(tasks.map((_, i) => i))
            : groupByAssignee(tasks).map((group) => (
                <section key={group.assignee} className={styles.person}>
                  <div className={styles.bar}>
                    <h3 className={styles.name}>
                      {group.assignee ?? "Ответственного не назвали"}
                      <span className={styles.amount}>
                        {withNoun(group.tasks.length, ["задача", "задачи", "задач"])}
                      </span>
                    </h3>
                    {group.assignee && (
                      <CopyButton
                        text={personToText(group.assignee, group.tasks.map((i) => tasks[i]))}
                        label="Скопировать"
                      />
                    )}
                  </div>
                  {renderTasks(group.tasks)}
                </section>
              ))}
        </div>
      </div>

      {isThreadVisible && activeTask !== null && quotes[activeTask] && (
        <QuoteThread key={activeTask} task={activeTask} />
      )}
    </section>
  );
}

/** На широком экране расшифровка лежит рядом, на узком — под задачами. */
function isBesideTranscript() {
  return matchMedia("(min-width: 60rem)").matches;
}

/** Прокручивает только расшифровку, сама страница остаётся на месте. */
function scrollTranscriptTo(task: number) {
  const transcript = document.getElementById("transcript-scroll");
  const quote = document.getElementById(`quote-${task}`);
  if (!transcript || !quote) return;

  const offset = quote.getBoundingClientRect().top - transcript.getBoundingClientRect().top;
  transcript.scrollBy({ top: offset - transcript.clientHeight * 0.4 });
}

/** Номера задач вылетают из своих цитат в тексте и садятся на место в списке. */
function flyFromQuotes(list: HTMLElement) {
  const items = list.querySelectorAll<HTMLElement>("[data-task]");
  const step = Math.min(160, 1600 / items.length);

  items.forEach((item, order) => {
    const badge = item.querySelector<HTMLElement>("[data-badge]")!;
    const source = document.getElementById(`quote-number-${item.dataset.task}`);
    const delay = 750 + order * step;

    if (source) {
      const from = source.getBoundingClientRect();
      const to = badge.getBoundingClientRect();
      const x = from.left - to.left;
      const y = Math.min(from.top, innerHeight) - to.top;

      badge.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(0.4)`, opacity: 0 },
          { transform: `translate(${x}px, ${y - 24}px) scale(1.25)`, opacity: 1, offset: 0.2 },
          { transform: `translate(${x * 0.35}px, ${y * 0.45 - 60}px) scale(1.2)`, offset: 0.65 },
          { transform: "none" },
        ],
        { duration: 950, delay, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "backwards" },
      );
    }

    for (const content of item.querySelectorAll("[data-content]")) {
      content.animate(
        [
          { opacity: 0, transform: "translateX(-16px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 450, delay: delay + 700, easing: "ease-out", fill: "backwards" },
      );
    }
  });
}
