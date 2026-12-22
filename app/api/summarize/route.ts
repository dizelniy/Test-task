import { z } from "zod";
import { AppError } from "@/lib/errors";
import { MAX_TRANSCRIPT_LENGTH } from "@/lib/schema";
import { summarizeMeeting } from "@/lib/summarize";

// Две попытки по 120 секунд и запас (см. lib/summarize.ts).
export const maxDuration = 260;

const requestSchema = z.object({ transcript: z.string() });

export async function POST(request: Request) {
  try {
    const body = requestSchema.safeParse(await request.json().catch(() => null));
    if (!body.success) throw new AppError("bad_request");

    const transcript = body.data.transcript.trim();
    if (!transcript) throw new AppError("empty");
    if (transcript.length > MAX_TRANSCRIPT_LENGTH) throw new AppError("too_long");

    return Response.json(await summarizeMeeting(transcript));
  } catch (error) {
    return errorResponse(error);
  }
}

function errorResponse(error: unknown) {
  const appError = error instanceof AppError ? error : new AppError("unexpected", { cause: error });

  // Подробности остаются в логах сервера. Текст встречи в логи не пишем.
  if (appError.status >= 500) {
    console.error(`[summarize] ${appError.code}`, appError.cause);
  }

  return Response.json(
    { error: { code: appError.code, message: appError.message } },
    { status: appError.status },
  );
}
