import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { getState } from "../store";

interface SseClient {
  reply: FastifyReply;
}

const clients = new Set<SseClient>();

let lastBroadcastIsStale: boolean | null = null;

function writeStateEvent(reply: FastifyReply): void {
  const state = getState();
  reply.raw.write(`event: state\ndata: ${JSON.stringify(state)}\n\n`);
}

export function broadcastState(): void {
  for (const client of clients) {
    try {
      writeStateEvent(client.reply);
    } catch {
      clients.delete(client);
    }
  }
  lastBroadcastIsStale = getState().isStale;
}

/**
 * Polls current isStale every 5s; if it just flipped since the last
 * broadcast, push an update to all connected SSE clients.
 */
export function startStaleWatcher(): NodeJS.Timeout {
  return setInterval(() => {
    const current = getState();
    if (lastBroadcastIsStale === null) {
      lastBroadcastIsStale = current.isStale;
      return;
    }
    if (current.isStale !== lastBroadcastIsStale) {
      broadcastState();
    }
  }, 5000);
}

export function registerStateRoutes(app: FastifyInstance): void {
  app.get("/api/state", async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.code(200).send(getState());
  });

  app.get("/events", (request: FastifyRequest, reply: FastifyReply) => {
    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    reply.raw.write("\n");

    const client: SseClient = { reply };
    clients.add(client);

    // Send current state immediately on connect.
    writeStateEvent(reply);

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
