import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import {
  bumpTrigger,
  getControlState,
  InvalidControlUpdateError,
  updateControlState,
} from "../store";

interface ControlParams {
  agentId: string;
}

interface ControlPatchBody {
  paused?: boolean;
  intervalSeconds?: number;
}

function isControlPatchBody(value: unknown): value is ControlPatchBody {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  if ("paused" in v && typeof v.paused !== "boolean") return false;
  if ("intervalSeconds" in v && typeof v.intervalSeconds !== "number") return false;
  return true;
}

/**
 * Control endpoints for agent collection behavior (pause/resume, interval,
 * on-demand trigger). Intentionally unauthenticated, separate from the
 * /api/agents/:agentId/snapshot ingestion route which requires X-API-Key.
 */
export function registerControlRoutes(app: FastifyInstance): void {
  app.get(
    "/api/agents/:agentId/control",
    async (
      request: FastifyRequest<{ Params: ControlParams }>,
      reply: FastifyReply
    ) => {
      const { agentId } = request.params;
      return reply.code(200).send(getControlState(agentId));
    }
  );

  app.patch(
    "/api/agents/:agentId/control",
    async (
      request: FastifyRequest<{ Params: ControlParams; Body: unknown }>,
      reply: FastifyReply
    ) => {
      const { agentId } = request.params;

      if (!isControlPatchBody(request.body)) {
        return reply.code(400).send({ ok: false, error: "invalid_payload" });
      }

      try {
        const updated = updateControlState(agentId, request.body);
        return reply.code(200).send(updated);
      } catch (err) {
        if (err instanceof InvalidControlUpdateError) {
          return reply.code(400).send({ ok: false, error: err.message });
        }
        throw err;
      }
    }
  );

  app.post(
    "/api/agents/:agentId/control/trigger",
    async (
      request: FastifyRequest<{ Params: ControlParams }>,
      reply: FastifyReply
    ) => {
      const { agentId } = request.params;
      const updated = bumpTrigger(agentId);
      return reply.code(200).send(updated);
    }
  );
}
