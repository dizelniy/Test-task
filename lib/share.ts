import type { MeetingSummary } from "./schema";

/**
 * Итоги встречи лежат в самой ссылке, после решётки. Эту часть адреса браузер не отправляет
 * на сервер, поэтому ни базы данных, ни входа не нужно, а мы не видим, чем люди делятся.
 *
 * Расшифровка и цитаты в ссылку не попадают: коллегам нужны итоги, а не весь разговор.
 */
export async function createShareLink({ summary, tasks }: MeetingSummary) {
  const short = [summary, tasks.map((task) => [task.title, task.assignee, task.deadline])];
  const packed = await pipe(
    new TextEncoder().encode(JSON.stringify(short)),
    new CompressionStream("deflate-raw"),
  );
  return `${location.origin}/share#${toBase64Url(packed)}`;
}

/** null означает, что ссылку обрезали или испортили при копировании. */
export async function readShareLink(hash: string): Promise<MeetingSummary | null> {
  try {
    const packed = fromBase64Url(hash.replace(/^#/, ""));
    const json = new TextDecoder().decode(
      await pipe(packed, new DecompressionStream("deflate-raw")),
    );
    const [summary, tasks] = JSON.parse(json);
    if (typeof summary !== "string" || !Array.isArray(tasks)) return null;

    return {
      summary,
      tasks: tasks.map(([title, assignee, deadline]) => ({
        title: String(title),
        assignee: textOrNull(assignee),
        deadline: textOrNull(deadline),
        quote: "",
      })),
    };
  } catch {
    return null;
  }
}

function textOrNull(value: unknown) {
  return typeof value === "string" && value ? value : null;
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, transform: CompressionStream | DecompressionStream) {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array) {
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function fromBase64Url(text: string) {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
