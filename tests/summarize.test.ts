import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { summarizeMeeting } from "@/lib/summarize";

// Подменяем только сеть: SDK, схема и разбор ответа работают по-настоящему.
const fetchMock = vi.fn<typeof fetch>();

const ANSWER = {
  summary: "Команда договорилась выпустить первую версию в пятницу.",
  tasks: [
    { title: "Подготовить макет", assignee: "Аня", deadline: null, quote: "Аня подготовит макет" },
  ],
  speakers: [{ label: "Спикер 1", name: "Аня" }],
};

/** Ответ модели приходит потоком событий. Режем его на мелкие куски, как в жизни. */
function modelReply(text: string | null, stopReason = "end_turn") {
  const events = [
    {
      type: "message_start",
      message: {
        id: "msg_1",
        type: "message",
        role: "assistant",
        model: "claude-opus-5-6",
        content: [],
        stop_reason: null,
        stop_sequence: null,
        usage: { input_tokens: 1, output_tokens: 1 },
      },
    },
    ...(text === null
      ? []
      : [
          { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } },
          ...(text.match(/[^]{1,9}/g) ?? []).map((part) => ({
            type: "content_block_delta",
            index: 0,
            delta: { type: "text_delta", text: part },
          })),
          { type: "content_block_stop", index: 0 },
        ]),
    {
      type: "message_delta",
      delta: { stop_reason: stopReason, stop_sequence: null },
      usage: { output_tokens: 1 },
    },
    { type: "message_stop" },
  ];

  return new Response(
    events.map((event) => `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`).join(""),
    { headers: { "content-type": "text/event-stream" } },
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
    fetchMock.mockResolvedValue(modelReply(JSON.stringify(ANSWER)));

    await expect(summarizeMeeting("Аня подготовит макет.")).resolves.toEqual(ANSWER);

    const request = JSON.parse(fetchMock.mock.calls[0][1]!.body as string);
    expect(request.messages[0].content).toContain("Аня подготовит макет.");
    expect(request.output_config.format.type).toBe("json_schema");
  });

  it("показывает ответ по мере готовности", async () => {
    fetchMock.mockResolvedValue(modelReply(JSON.stringify(ANSWER)));
    const onPartial = vi.fn();

    await summarizeMeeting("Аня подготовит макет.", { onPartial });

    const steps = onPartial.mock.calls.map(([partial]) => partial);
    expect(steps[0].summary.length).toBeLessThan(ANSWER.summary.length);
    expect(steps.at(-1)).toEqual({ summary: ANSWER.summary, tasks: ANSWER.tasks });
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

  it("узнаёт перегрузку, даже если она случилась посреди ответа", async () => {
    const start = (await modelReply('{"summary":"Нач').text()).split("event: content_block_stop")[0];
    const error = { type: "error", error: { type: "overloaded_error", message: "Overloaded" } };
    fetchMock.mockImplementation(
      async () =>
        new Response(`${start}event: error\ndata: ${JSON.stringify(error)}\n\n`, {
          headers: { "content-type": "text/event-stream" },
        }),
    );

    await expect(summarizeMeeting("Текст")).rejects.toMatchObject({ code: "busy" });
  });

  it("без ключа не обращается к модели", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");

    await expect(summarizeMeeting("Текст")).rejects.toMatchObject({ code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
