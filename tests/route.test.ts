import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/summarize/route";
import { AppError } from "@/lib/errors";
import { MAX_TRANSCRIPT_LENGTH, type SummaryEvent } from "@/lib/schema";
import { summarizeMeeting } from "@/lib/summarize";

vi.mock("@/lib/summarize", () => ({ summarizeMeeting: vi.fn() }));
const summarize = vi.mocked(summarizeMeeting);

function send(body: string) {
  return POST(new Request("http://localhost/api/summarize", { method: "POST", body }));
}

/** Все события из ответа: по одному JSON на строку. */
async function read(response: Response): Promise<SummaryEvent[]> {
  return (await response.text()).trim().split("\n").map((line) => JSON.parse(line));
}

beforeEach(() => {
  summarize.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/summarize", () => {
  it("присылает ответ по частям, а в конце целиком", async () => {
    const summary = { summary: "Готово.", tasks: [], speakers: [] };
    summarize.mockImplementation(async (_transcript, options) => {
      options?.onPartial?.({ summary: "Гот", tasks: [] });
      return summary;
    });

    const response = await send(JSON.stringify({ transcript: " Текст встречи " }));

    expect(response.status).toBe(200);
    expect(await read(response)).toEqual([
      { type: "partial", result: { summary: "Гот", tasks: [] } },
      { type: "done", result: summary },
    ]);
    expect(summarize.mock.calls[0][0]).toBe("Текст встречи");
  });

  it("прекращает запрос к модели, если пользователь его отменил", async () => {
    let signal: AbortSignal | undefined;
    summarize.mockImplementation((_transcript, options) => {
      signal = options?.signal;
      return new Promise(() => {});
    });

    const response = await send(JSON.stringify({ transcript: "Текст" }));
    await response.body!.cancel();

    expect(signal?.aborted).toBe(true);
  });

  it.each([
    ["пустой текст", JSON.stringify({ transcript: " \n " }), 400, "empty"],
    ["не JSON", "привет", 400, "bad_request"],
    ["нет поля transcript", "{}", 400, "bad_request"],
    [
      "слишком длинный текст",
      JSON.stringify({ transcript: "а".repeat(MAX_TRANSCRIPT_LENGTH + 1) }),
      413,
      "too_long",
    ],
  ])("не обращается к модели: %s", async (_name, body, status, code) => {
    const response = await send(body);

    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(code);
    expect(summarize).not.toHaveBeenCalled();
  });

  it("передаёт понятную ошибку, если модель перегружена", async () => {
    summarize.mockRejectedValue(new AppError("busy"));

    const events = await read(await send(JSON.stringify({ transcript: "Текст" })));

    expect(events).toEqual([
      { type: "error", error: { code: "busy", message: expect.stringContaining("перегружена") } },
    ]);
  });

  it("не показывает пользователю детали неожиданной ошибки", async () => {
    summarize.mockRejectedValue(new Error("secret stack trace"));

    const response = await send(JSON.stringify({ transcript: "Текст" }));

    expect(await response.text()).not.toContain("secret");
  });
});
