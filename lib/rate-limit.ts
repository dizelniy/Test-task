import { AppError } from "./errors";

const WINDOW = 10 * 60 * 1000;

/** Сколько запросов с одного адреса принимаем за десять минут. */
const LIMITS = {
  summarize: 15,
  // Запись отправляется частями по десять минут, поэтому на одну встречу нужно несколько запросов.
  transcribe: 40,
};

const visits = new Map<string, number[]>();

/**
 * Защищает кошелёк от одного слишком активного посетителя.
 *
 * Счётчик живёт в памяти процесса: на Vercel их бывает несколько, и лимит у каждого свой.
 * Общий лимит на все процессы включается правилом Vercel Firewall, команда есть в README.
 */
export function checkRateLimit(action: keyof typeof LIMITS, request: Request, now = Date.now()) {
  forgetOld(now);

  const key = `${action} ${addressOf(request)}`;
  const recent = visits.get(key) ?? [];
  if (recent.length >= LIMITS[action]) throw new AppError("too_many_requests");

  visits.set(key, [...recent, now]);
}

function forgetOld(now: number) {
  for (const [key, times] of visits) {
    const recent = times.filter((time) => now - time < WINDOW);
    if (recent.length > 0) visits.set(key, recent);
    else visits.delete(key);
  }
}

/** На Vercel этот заголовок ставит сама платформа, подделать его снаружи нельзя. */
function addressOf(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}
