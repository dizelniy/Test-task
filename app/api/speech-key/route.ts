import { errorResponse } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { createSpeechKey } from "@/lib/speech-key";

/** Выдаёт браузеру временный ключ для расшифровки одной записи. */
export async function POST(request: Request) {
  try {
    checkRateLimit("speech-key", request);
    const key = await createSpeechKey();
    return Response.json({ key }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse("speech-key", error);
  }
}
