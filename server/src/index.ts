import Fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "./config";
import { registerSnapshotRoute } from "./routes/snapshot";
import { registerStateRoutes, startStaleWatcher } from "./routes/state";
import { registerControlRoutes } from "./routes/control";

async function main(): Promise<void> {
  const app = Fastify({
    logger: true,
  });

  await app.register(cors, {
    origin: config.allowedOrigins,
  });

  app.get("/healthz", async (_request, reply) => {
    return reply.code(200).send({ ok: true });
  });

  registerSnapshotRoute(app);
  registerStateRoutes(app);
  registerControlRoutes(app);

  const staleWatcherTimer = startStaleWatcher();

  app.addHook("onClose", (_instance, done) => {
    clearInterval(staleWatcherTimer);
    done();
  });

  try {
    await app.listen({ port: config.port, host: "0.0.0.0" });
    app.log.info(`multi-dash server listening on port ${config.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
