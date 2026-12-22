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
function modelReply(text: string, finishReason = "stop") {
  const chunks = [
    ...(text.match(/[^]{1,9}/g) ?? []).map((content) => ({
      choices: [{ index: 0, delta: { content }, finish_reason: null as string | null }],
    })),
    { choices: [{ index: 0, delta: { content: "" }, finish_reason: finishReason }] },
  ];
  return stream(chunks);
}

function stream(chunks: object[]) {
  const lines = chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\n\n`);
  // Пока модель думает, OpenRouter присылает комментарии, чтобы соединение не закрылось.
  return new Response([": OPENROUTER PROCESSING\n\n", ...lines, "data: [DONE]\n\n"].join(""), {
    headers: { "content-type": "text/event-stream" },
  });
}

/** OpenRouter сообщает, когда обнулится лимит, в миллисекундах. */
const resetIn = (seconds: number) => ({ "x-ratelimit-reset": String(Date.now() + seconds * 1000) });

function apiError(status: number, headers: Record<string, string> = {}, metadata?: object) {
  return new Response(JSON.stringify({ error: { code: status, message: "x", metadata } }), {
    status,
    headers: { "content-type": "application/json", "x-should-retry": "false", ...headers },
  });
}

/** Модерация отклонила текст. В ответе OpenRouter есть его кусок, в логи он попасть не должен. */
const flagged = () => apiError(403, {}, { reasons: ["violence"], flagged_input: "Аня подготовит…" });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("OPENROUTER_API_KEY", "test-key");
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
    expect(request.model).toBe("anthropic/claude-haiku-5.5");
    expect(request.messages[1].content).toContain("Аня подготовит макет.");
    expect(request.response_format.type).toBe("json_schema");
  });

  it("показывает ответ по мере готовности", async () => {
    fetchMock.mockResolvedValue(modelReply(JSON.stringify(ANSWER)));
    const onPartial = vi.fn();

    await summarizeMeeting("Аня подготовит макет.", { onPartial });

    const steps = onPartial.mock.calls.map(([partial]) => partial);
    expect(steps[0].summary.length).toBeLessThan(ANSWER.summary.length);
    expect(steps.at(-1)).toEqual({ summary: ANSWER.summary, tasks: ANSWER.tasks });
  });

  it("понимает ответ, даже если модель добавила вокруг него лишнее", async () => {
    const answer = "Вот итоги:\n```json\n" + JSON.stringify(ANSWER) + "\n```";
    fetchMock.mockResolvedValue(modelReply(answer));

    await expect(summarizeMeeting("Аня подготовит макет.")).resolves.toEqual(ANSWER);
  });

  it.each([
    ["отказ модели", () => modelReply("", "content_filter"), "refused"],
    ["отказ модерации", flagged, "refused"],
    ["обрезанный ответ", () => modelReply('{"summary": "Кома', "length"), "bad_answer"],
    ["ответ не по схеме", () => modelReply('{"summary": 1}'), "bad_answer"],
    ["пустой ответ", () => modelReply(""), "bad_answer"],
    ["неверный ключ", () => apiError(401), "not_configured"],
    ["ключу запрещена модель", () => apiError(403), "not_configured"],
    ["модель убрали", () => apiError(404), "not_configured"],
    ["лимит на минуту", () => apiError(429, resetIn(40)), "busy"],
    ["лимит на день", () => apiError(429, resetIn(6 * 3600)), "daily_limit"],
    ["лимит у самой модели", () => apiError(429), "busy"],
    ["перегрузка", () => apiError(503), "busy"],
    ["сбой на стороне модели", () => apiError(500), "unexpected"],
  ])("превращает сбой в понятную ошибку: %s", async (_name, reply, code) => {
    fetchMock.mockImplementation(async () => reply());

    await expect(summarizeMeeting("Текст")).rejects.toMatchObject({ code });
  });

  it("узнаёт перегрузку, даже если она случилась посреди ответа", async () => {
    fetchMock.mockImplementation(async () =>
      stream([
        { choices: [{ index: 0, delta: { content: '{"summary":"Нач' }, finish_reason: null }] },
        {
          error: { code: 502, message: "Provider disconnected unexpectedly" },
          choices: [{ index: 0, delta: { content: "" }, finish_reason: "error" }],
        },
      ]),
    );

    await expect(summarizeMeeting("Текст")).rejects.toMatchObject({ code: "busy" });
  });

  it("без ключа не обращается к модели", async () => {
    vi.stubEnv("OPENROUTER_API_KEY", "");

    await expect(summarizeMeeting("Текст")).rejects.toMatchObject({ code: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
