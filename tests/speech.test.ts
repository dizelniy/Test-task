import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { transcribe } from "@/lib/speech";

// Сжатие работает только в браузере. Подменяем его и сеть, SDK работает по-настоящему.
vi.mock("@/lib/recording", () => ({ prepareRecording: async (file: File) => file }));

const RESULTS = [
  { type: "word", alternatives: [{ content: "Проверишь", speaker: "S1" }] },
  { type: "word", alternatives: [{ content: "Проверю", speaker: "S2" }] },
];

let config: FormDataEntryValue | null;

beforeEach(() => {
  config = null;
  vi.stubGlobal("fetch", async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes("speech-key")) return Response.json({ key: "temporary" });
    if (init?.method === "POST") {
      config = (init.body as FormData).get("config");
      return Response.json({ id: "job" }, { status: 201 });
    }
    if (url.includes("transcript")) return Response.json({ results: RESULTS });
    return Response.json({ job: { id: "job", status: "done" } });
  });
});

afterEach(() => vi.unstubAllGlobals());

describe("transcribe", () => {
  it("превращает запись в диалог и просит сервис внимательнее различать голоса", async () => {
    const file = new File(["звук"], "Встреча.mp3");
    const text = await transcribe(file, new AbortController().signal, () => {});

    expect(text).toBe("Спикер 1: Проверишь\nСпикер 2: Проверю");
    // С обычной чувствительностью (0,5) сервис слил мужской и женский голос в один.
    const { speaker_diarization_config } = JSON.parse(String(config)).transcription_config;
    expect(speaker_diarization_config?.speaker_sensitivity).toBeGreaterThan(0.7);
  });
});
