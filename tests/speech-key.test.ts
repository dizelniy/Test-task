import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/speech-key/route";

// Подменяем только сеть, SDK работает по-настоящему.
const fetchMock = vi.fn<typeof fetch>();
const send = () => POST(new Request("http://localhost/api/speech-key", { method: "POST" }));

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("SPEECHMATICS_API_KEY", "main-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("POST /api/speech-key", () => {
  it("отдаёт временный ключ, а не постоянный", async () => {
    fetchMock.mockImplementation(async () => Response.json({ key_value: "temporary" }));

    const response = await send();
    await send();

    expect(await response.json()).toEqual({ key: "temporary" });
    const [first, second] = fetchMock.mock.calls.map(([, init]) => JSON.parse(init!.body as string));
    expect(first.ttl).toBe(3600);
    // У каждого ключа своя метка: по нему не прочитать чужую запись.
    expect(first.client_ref).not.toBe(second.client_ref);
  });

  it("если сервис отказал, объясняет, что делать, и не показывает подробности", async () => {
    fetchMock.mockImplementation(async () => new Response("no", { status: 403 }));

    const response = await send();

    expect(response.status).toBe(503);
    expect((await response.json()).error.message).toMatch(/Вставьте текст встречи/);
  });

  it("без ключа не обращается к сервису", async () => {
    vi.stubEnv("SPEECHMATICS_API_KEY", "");

    expect((await send()).status).toBe(503);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
