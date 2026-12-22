import { describe, expect, it } from "vitest";
import { cleanTranscript, readTranscriptFile } from "@/lib/files";

describe("cleanTranscript", () => {
  it("убирает таймкоды и разметку субтитров Zoom и Teams, сохраняя имена", () => {
    const vtt = [
      "WEBVTT",
      "",
      "1",
      "00:00:01.000 --> 00:00:03.000",
      "<v Аня Петрова>Договорились на пятницу.</v>",
      "",
      "2",
      "00:00:03.000 --> 00:00:05.000",
      "<v Аня Петрова>Макет за мной.</v>",
      "",
      "3",
      "00:00:05.500 --> 00:00:07.000",
      "Борис: Проверю форму.",
    ].join("\r\n");

    expect(cleanTranscript(vtt)).toBe(
      "Аня Петрова: Договорились на пятницу. Макет за мной.\nБорис: Проверю форму.",
    );
  });

  it("понимает srt", () => {
    const srt = "1\n00:00:01,000 --> 00:00:02,000\nПривет\n\n2\n00:00:02,000 --> 00:00:03,000\nвсем\n";
    expect(cleanTranscript(srt)).toBe("Привет\nвсем");
  });

  it("обычный текст не трогает", () => {
    const text = "Аня: В 10:30 созвон.\n\n1\nБорис: Ок.";
    expect(cleanTranscript(text)).toBe(text);
  });
});

describe("readTranscriptFile", () => {
  it("читает старую кодировку Windows", async () => {
    const bytes = new Uint8Array([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2]); // «Привет» в windows-1251
    await expect(readTranscriptFile(new File([bytes], "встреча.txt"))).resolves.toBe("Привет");
  });

  it("объясняет, какие файлы подходят", async () => {
    await expect(readTranscriptFile(new File(["x"], "запись.mp3"))).rejects.toThrow(/\.txt/);
  });

  it("сообщает о пустом файле", async () => {
    await expect(readTranscriptFile(new File([" \n"], "a.txt"))).rejects.toThrow(/нет текста/);
  });
});
