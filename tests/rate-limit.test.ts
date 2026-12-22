import { describe, expect, it } from "vitest";
import { checkRateLimit } from "@/lib/rate-limit";

const MINUTE = 60_000;

function from(address: string) {
  return new Request("http://localhost", { headers: { "x-forwarded-for": `${address}, 10.0.0.1` } });
}

function visit(address: string, now: number) {
  try {
    checkRateLimit("summarize", from(address), now);
    return true;
  } catch {
    return false;
  }
}

describe("checkRateLimit", () => {
  it("останавливает только того, кто превысил лимит, и пускает его снова через десять минут", () => {
    const start = 1_000_000;
    for (let i = 0; i < 15; i++) expect(visit("1.1.1.1", start + i)).toBe(true);

    expect(visit("1.1.1.1", start + MINUTE)).toBe(false);
    expect(visit("2.2.2.2", start + MINUTE)).toBe(true);
    expect(visit("1.1.1.1", start + 11 * MINUTE)).toBe(true);
  });

  it("считает разборы и расшифровку записей отдельно", () => {
    const now = 9_000_000;
    for (let i = 0; i < 15; i++) visit("3.3.3.3", now);

    expect(() => checkRateLimit("transcribe", from("3.3.3.3"), now)).not.toThrow();
    expect(() => checkRateLimit("summarize", from("3.3.3.3"), now)).toThrow(/Слишком много/);
  });
});
