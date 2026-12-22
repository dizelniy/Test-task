import { z } from "zod";
import { AppError, errorResponse, reportError } from "@/lib/errors";
import { checkRateLimit } from "@/lib/rate-limit";
import { MAX_TRANSCRIPT_LENGTH, type SummaryEvent } from "@/lib/schema";
import { summarizeMeeting } from "@/lib/summarize";

// Чуть больше, чем ждёт сам запрос к модели (см. lib/summarize.ts).
export const maxDuration = 260;

const requestSchema = z.object({ transcript: z.string() });

export async function POST(request: Request) {
  let transcript: string;
  try {
    transcript = await readTranscript(request);
    checkRateLimit("summarize", request);
  } catch (error) {
    return errorResponse("summarize", error);
  }

  return streamSummary(transcript, request.signal);
}

async function readTranscript(request: Request) {
  const body = requestSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) throw new AppError("bad_request");

  const transcript = body.data.transcript.trim();
  if (!transcript) throw new AppError("empty");
  if (transcript.length > MAX_TRANSCRIPT_LENGTH) throw new AppError("too_long");
  return transcript;
}

/** Отдаёт ответ модели по мере готовности, по одному событию на строку. */
function streamSummary(transcript: string, disconnected: AbortSignal) {
  const cancelled = new AbortController();
  const signal = AbortSignal.any([disconnected, cancelled.signal]);

  const stream = new ReadableStream<string>({
    async start(controller) {
      function send(event: SummaryEvent) {
        if (!signal.aborted) controller.enqueue(JSON.stringify(event) + "\n");
      }

      try {
        const result = await summarizeMeeting(transcript, {
          signal,
          onPartial: (partial) => send({ type: "partial", result: partial }),
        });
        send({ type: "done", result });
      } catch (error) {
        // Статус 200 уже ушёл, поэтому ошибка приходит последней строкой.
        if (!signal.aborted) send({ type: "error", error: reportError("summarize", error).body });
      }
      if (!signal.aborted) controller.close();
    },
    // Страницу закрыли или нажали «Отменить»: не платим за ответ, который никто не прочитает.
    cancel: () => cancelled.abort(),
  });

  return new Response(stream.pipeThrough(new TextEncoderStream()), {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
    },
  });
}
