import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/summarize/route";
import { AppError } from "@/lib/errors";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/schema";
import { summarizeMeeting } from "@/lib/summarize";

vi.mock("@/lib/summarize", () => ({ summarizeMeeting: vi.fn() }));
const summarize = vi.mocked(summarizeMeeting);

function send(body: string) {
  return POST(new Request("http://localhost/api/summarize", { method: "POST", body }));
}

beforeEach(() => {
  summarize.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/summarize", () => {
  it("возвращает резюме и задачи", async () => {
    const summary = { summary: "Готово.", tasks: [] };
    summarize.mockResolvedValue(summary);

    const response = await send(JSON.stringify({ transcript: " Текст встречи " }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(summary);
    expect(summarize).toHaveBeenCalledWith("Текст встречи");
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

    const response = await send(JSON.stringify({ transcript: "Текст" }));

    expect(response.status).toBe(503);
    expect((await response.json()).error).toMatchObject({ code: "busy" });
  });

  it("не показывает пользователю детали неожиданной ошибки", async () => {
    summarize.mockRejectedValue(new Error("secret stack trace"));

    const response = await send(JSON.stringify({ transcript: "Текст" }));

    expect(response.status).toBe(500);
    expect(await response.text()).not.toContain("secret");
  });
});
