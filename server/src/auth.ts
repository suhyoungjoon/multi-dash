import { timingSafeEqual } from "node:crypto";
import { config } from "./config";

/**
 * Constant-time comparison of the provided API key against the configured one.
 * Returns false if lengths differ (timingSafeEqual requires equal-length buffers)
 * or if the configured key is empty.
 */
export function isValidApiKey(provided: string | undefined | null): boolean {
  if (!provided || !config.apiKey) {
    return false;
  }

  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(config.apiKey, "utf8");

  if (providedBuf.length !== expectedBuf.length) {
    // Still do a dummy timingSafeEqual to avoid leaking length via timing,
    // comparing the provided buffer against itself.
    timingSafeEqual(providedBuf, providedBuf);
    return false;
  }

  return timingSafeEqual(providedBuf, expectedBuf);
}
