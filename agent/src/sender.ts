import type { SnapshotPayload, SnapshotResponse } from "@multi-dash/shared";
import { config } from "./config";

async function postSnapshot(payload: SnapshotPayload): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.requestTimeoutMs);

  try {
    const response = await fetch(`${config.serverUrl}/api/agents/${config.agentId}/snapshot`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": config.apiKey,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Sends the snapshot to the server. Retries once on failure (network error,
 * timeout, or non-2xx response). Errors are logged and absorbed; the caller
 * does not need to handle thrown exceptions.
 */
export async function sendSnapshot(payload: SnapshotPayload): Promise<void> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await postSnapshot(payload);
      if (response.ok) {
        const data = (await response.json()) as SnapshotResponse;
        if (data.ok) {
          console.log(`[sender] snapshot sent successfully (receivedAt=${data.receivedAt})`);
        } else {
          console.error(`[sender] server rejected snapshot: ${data.error}`);
        }
        return;
      }

      const text = await response.text().catch(() => "");
      console.error(
        `[sender] attempt ${attempt} failed with status ${response.status}: ${text}`
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[sender] attempt ${attempt} failed: ${message}`);
    }

    if (attempt === 1) {
      console.log("[sender] retrying once...");
    }
  }

  console.error("[sender] snapshot send failed after retry, will try again next cycle");
}
