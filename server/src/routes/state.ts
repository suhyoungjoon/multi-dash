import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import type { AgentsListResponse } from "@multi-dash/shared";
import { getAgentState, getAllAgentStates } from "../store";
import { config } from "../config";

interface SseClient {
  reply: FastifyReply;
}

const clients = new Set<SseClient>();

let lastBroadcastIsStaleSignature: string | null = null;

function getAgentsListResponse(): AgentsListResponse {
  return { agents: getAllAgentStates() };
}

function staleSignature(response: AgentsListResponse): string {
  return response.agents.map((a) => `${a.agentId}:${a.isStale}`).join(",");
}

function writeAgentsEvent(reply: FastifyReply): void {
  const response = getAgentsListResponse();
  reply.raw.write(`event: state\ndata: ${JSON.stringify(response)}\n\n`);
}

export function broadcastState(): void {
  for (const client of clients) {
    try {
      writeAgentsEvent(client.reply);
    } catch {
      clients.delete(client);
    }
  }
  lastBroadcastIsStaleSignature = staleSignature(getAgentsListResponse());
}

/**
 * Polls current isStale every 5s; if it just flipped since the last
 * broadcast, push an update to all connected SSE clients.
 */
export function startStaleWatcher(): NodeJS.Timeout {
  return setInterval(() => {
    const current = staleSignature(getAgentsListResponse());
    if (lastBroadcastIsStaleSignature === null) {
      lastBroadcastIsStaleSignature = current;
      return;
    }
    if (current !== lastBroadcastIsStaleSignature) {
      broadcastState();
    }
  }, 5000);
}

interface AgentStateParams {
  agentId: string;
}

export function registerStateRoutes(app: FastifyInstance): void {
  app.get("/api/agents", async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.code(200).send(getAgentsListResponse());
  });

  app.get(
    "/api/agents/:agentId/state",
    async (
      request: FastifyRequest<{ Params: AgentStateParams }>,
      reply: FastifyReply
    ) => {
      const { agentId } = request.params;
      const state = getAgentState(agentId);
      if (!state) {
        return reply.code(404).send({ ok: false, error: "agent_not_found" });
      }
      return reply.code(200).send(state);
    }
  );

  app.get("/events", (request: FastifyRequest, reply: FastifyReply) => {
    // SSE uses the raw response, which bypasses Fastify's onSend hook chain
    // (and therefore @fastify/cors). Set the CORS header manually so the
    // browser's EventSource can read this cross-origin response.
    const headers: Record<string, string> = {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      Vary: "Origin",
    };
    const origin = request.headers.origin;
    if (origin && config.allowedOrigins.includes(origin)) {
      headers["Access-Control-Allow-Origin"] = origin;
    }
    reply.raw.writeHead(200, headers);
    reply.raw.write("\n");

    const client: SseClient = { reply };
    clients.add(client);

    // Send current state immediately on connect.
    writeAgentsEvent(reply);

    const keepAlive = setInterval(() => {
      try {
        reply.raw.write(": keep-alive\n\n");
      } catch {
        clearInterval(keepAlive);
      }
    }, 20000);

    request.raw.on("close", () => {
      clearInterval(keepAlive);
      clients.delete(client);
    });
  });
}
