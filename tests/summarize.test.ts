import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { summarizeMeeting } from "@/lib/summarize";

// Подменяем только сеть: SDK, схема и разбор ответа работают по-настоящему.
const fetchMock = vi.fn<typeof fetch>();

const SUMMARY = {
  summary: "Команда договорилась выпустить первую версию в пятницу.",
  tasks: [
    { title: "Подготовить макет", assignee: "Аня", deadline: null, quote: "Аня подготовит макет" },
  ],
};

function modelReply(text: string | null, stopReason = "end_turn") {
  return new Response(
    JSON.stringify({
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-opus-5-6",
      content: text === null ? [] : [{ type: "text", text }],
      stop_reason: stopReason,
      stop_sequence: null,
      usage: { input_tokens: 1, output_tokens: 1 },
    }),
    { headers: { "content-type": "application/json" } },
  );
}

function apiError(status: number) {
  return new Response(JSON.stringify({ type: "error", error: { type: "api_error", message: "x" } }), {
    status,
    headers: { "content-type": "application/json", "x-should-retry": "false" },
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.stubEnv("ANTHROPIC_BASE_URL", "http://model.test");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("summarizeMeeting", () => {
  it("отправляет текст встречи и возвращает разобранный ответ", async () => {
    fetchMock.mockResolvedValue(modelReply(JSON.stringify(SUMMARY)));

    await expect(summarizeMeeting("Аня подготовит макет.")).resolves.toEqual(SUMMARY);

    const request = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
    expect(request.messages[0].content).toContain("Аня подготовит макет.");
    expect(request.output_config.format.type).toBe("json_schema");
  });

  it.each([
    ["отказ модели", () => modelReply(null, "refusal"), "refused"],
    ["обрезанный ответ", () => modelReply('{"summary": "Кома', "max_tokens"), "bad_answer"],
    ["ответ не по схеме", () => modelReply('{"summary": 1}', "schema_enforcement_failed"), "bad_answer"],
    ["пустой ответ", () => modelReply(null), "bad_answer"],
    ["неверный ключ", () => apiError(401), "not_configured"],
    ["лимит запросов", () => apiError(429), "busy"],
    ["перегрузка", () => apiError(529), "busy"],
    ["сбой на стороне модели", () => apiError(500), "unexpected"],
  ])("превращает сбой в понятную ошибку: %s", async (_name, reply, code) => {
    fetchMock.mockImplementation(async () => reply());

    await expect(summarizeMeeting("Текст")).rejects.toMatchObject({ code });
  });

  it("без ключа не обращается к модели", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");

    await expect(summarizeMeeting("Текст")).rejects.toMatchObject({ code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
