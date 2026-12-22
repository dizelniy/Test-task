import { prefersReducedMotion } from "./motion";

/** Между двумя вылетами, чтобы задачи, пришедшие разом, не слиплись в одну. */
const GAP = 170;
let lastFlight = 0;

/** Фраза вылетает из разговора и превращается в задачу. */
export function flyFromTranscript(item: HTMLElement, index: number) {
  if (prefersReducedMotion()) return;

  const now = performance.now();
  const delay = Math.max(0, lastFlight + GAP - now);
  lastFlight = now + delay;

  const quote = item.querySelector<HTMLElement>("[data-quote]");
  const source = document.getElementById(`quote-${index}`);
  const sheet = document.getElementById("transcript-scroll");

  item.animate(
    [
      { opacity: 0, transform: "translateY(18px) scale(0.98)" },
      { opacity: 1, transform: "none" },
    ],
    { duration: 500, delay: delay + 260, easing: "ease-out", fill: "backwards" },
  );
  if (!quote || !source || !sheet) return;

  // Летит копия, потому что сама карточка ещё прозрачная.
  const from = source.getBoundingClientRect();
  const to = quote.getBoundingClientRect();
  const window = sheet.getBoundingClientRect();
  const startY = Math.min(Math.max(from.top, window.top), window.bottom - 30);

  const ghost = quote.cloneNode(true) as HTMLElement;
  ghost.removeAttribute("data-quote");
  ghost.setAttribute("aria-hidden", "true");
  Object.assign(ghost.style, {
    position: "fixed",
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    margin: "0",
    background: "#fff",
    color: "var(--ink)",
    zIndex: "5",
    pointerEvents: "none",
  });
  document.body.append(ghost);

  const x = Math.min(from.left, innerWidth - to.width * 0.6) - to.left;
  const y = startY - to.top;
  ghost.animate(
    [
      { transform: `translate(${x}px, ${y}px) scale(0.9)`, opacity: 0 },
      { transform: `translate(${x}px, ${y - 16}px) rotate(-1.5deg)`, opacity: 1, offset: 0.18 },
      { transform: `translate(${x * 0.35}px, ${y * 0.4 - 50}px) rotate(1.5deg)`, offset: 0.62 },
      { transform: "none", opacity: 1 },
    ],
    { duration: 820, delay, easing: "cubic-bezier(0.45, 0, 0.2, 1)", fill: "backwards" },
  ).onfinish = () => ghost.remove();
}
