import { createSpeechmaticsJWT } from "@speechmatics/auth";
import { AppError } from "./errors";

/** Часа хватает, чтобы отправить двухчасовую запись и дождаться текста. */
const LIFETIME = 60 * 60;

/**
 * Временный ключ, с которым браузер отправляет запись прямо в сервис распознавания речи.
 * Постоянный ключ остаётся на сервере.
 */
export async function createSpeechKey() {
  const apiKey = process.env.SPEECHMATICS_API_KEY;
  if (!apiKey) {
    throw new AppError("speech_unavailable", { cause: "Не задана переменная SPEECHMATICS_API_KEY" });
  }

  try {
    return await createSpeechmaticsJWT({
      type: "batch",
      apiKey,
      ttl: LIFETIME,
      region: "eu",
      // По такому ключу видны только свои записи, а метка у каждого ключа новая.
      clientRef: crypto.randomUUID(),
    });
  } catch (error) {
    throw new AppError("speech_unavailable", { cause: error });
  }
}
