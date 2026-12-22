import { AppError, errorResponse } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { MAX_AUDIO_SIZE } from "@/lib/schema";
import { transcribe } from "@/lib/transcribe";

export const maxDuration = 260;

/** Принимает одну часть записи, до десяти минут, и возвращает её текст. */
export async function POST(request: Request) {
  try {
    const form = await request.formData().catch(() => null);
    const audio = form?.get("audio");
    const before = form?.get("before");
    if (!(audio instanceof Blob) || audio.size === 0) throw new AppError("bad_request");
    if (audio.size > MAX_AUDIO_SIZE) throw new AppError("too_large");
    checkRateLimit("transcribe", request);

    const text = await transcribe(
      audio,
      typeof before === "string" ? before.slice(-400) : "",
      request.signal,
    );
    return Response.json({ text });
  } catch (error) {
    return errorResponse("transcribe", error);
  }
}
