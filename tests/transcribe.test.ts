import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/transcribe/route";
import { MAX_AUDIO_SIZE } from "@/lib/schema";

// Подменяем только сеть, SDK работает по-настоящему.
const fetchMock = vi.fn<typeof fetch>();

function send(audio?: Blob, before?: string) {
  const form = new FormData();
  if (audio) form.set("audio", audio);
  if (before) form.set("before", before);
  return POST(new Request("http://localhost/api/transcribe", { method: "POST", body: form }));
}

function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "x-should-retry": "false" },
  });
}

const AUDIO = new Blob(["звук"], { type: "audio/webm" });

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("OPENAI_API_KEY", "test-key");
  vi.stubEnv("OPENAI_BASE_URL", "http://speech.test/v1");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/transcribe", () => {
  it("возвращает текст записи", async () => {
    fetchMock.mockImplementation(async () => reply({ text: " Аня подготовит макет. " }));

    const response = await send(AUDIO, "Конец прошлой части");

    expect(await response.json()).toEqual({ text: "Аня подготовит макет." });
    const form = fetchMock.mock.lastCall![1]!.body as FormData;
    expect(form.get("model")).toBe("gpt-transcribe");
    expect(form.get("prompt")).toBe("Конец прошлой части");
    expect((form.get("file") as File).name).toBe("recording.webm");
  });

  it("не обращается к модели без записи и со слишком большой записью", async () => {
    expect((await send()).status).toBe(400);
    expect((await send(new Blob([new Uint8Array(MAX_AUDIO_SIZE + 1)]))).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([
    ["запись не читается", () => reply({ error: { message: "x" } }, 400), 422],
    ["перегрузка", () => reply({ error: { message: "x" } }, 429), 503],
    ["закончились деньги", () => reply({ error: { code: "insufficient_quota" } }, 429), 500],
    ["неверный ключ", () => reply({ error: { message: "x" } }, 401), 500],
  ])("превращает сбой в понятную ошибку: %s", async (_name, answer, status) => {
    fetchMock.mockImplementation(async () => answer());

    const response = await send(AUDIO);

    expect(response.status).toBe(status);
    expect((await response.json()).error.message).toMatch(/[а-я]/);
  });

  it("без ключа не обращается к модели", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");

    expect((await send(AUDIO)).status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
