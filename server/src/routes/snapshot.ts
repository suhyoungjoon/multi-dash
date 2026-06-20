import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { DocFileInfo, PaneData, SnapshotPayload } from "@multi-dash/shared";
import { isValidApiKey } from "../auth";
import { updateState } from "../store";
import { broadcastState } from "./state";

function isPaneData(value: unknown): value is PaneData {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.index === "number" &&
    typeof v.title === "string" &&
    typeof v.content === "string"
  );
}

function isDocFileInfo(value: unknown): value is DocFileInfo {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v.name === "string" &&
    typeof v.modifiedAt === "string" &&
    typeof v.sizeBytes === "number"
  );
}

function isSnapshotPayload(value: unknown): value is SnapshotPayload {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if (typeof v.collectedAt !== "string") return false;
  if (!Array.isArray(v.panes) || !v.panes.every(isPaneData)) return false;
  if (!Array.isArray(v.docs) || !v.docs.every(isDocFileInfo)) return false;
  return true;
}

export function registerSnapshotRoute(app: FastifyInstance): void {
  app.post(
    "/api/snapshot",
    async (request: FastifyRequest, reply: FastifyReply) => {
      const apiKey = request.headers["x-api-key"];
      const apiKeyValue = Array.isArray(apiKey) ? apiKey[0] : apiKey;

      if (!isValidApiKey(apiKeyValue)) {
        return reply.code(401).send({ ok: false, error: "invalid_api_key" });
      }

      if (!isSnapshotPayload(request.body)) {
        return reply.code(400).send({ ok: false, error: "invalid_payload" });
      }

      const payload = request.body;
      const receivedAt = updateState(payload.panes, payload.docs);
      broadcastState();

      return reply.code(200).send({ ok: true, receivedAt });
    }
  );
}
