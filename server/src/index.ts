import Fastify from "fastify";
import { config } from "./config";
import { registerSnapshotRoute } from "./routes/snapshot";
import { registerStateRoutes, startStaleWatcher } from "./routes/state";
import { registerDashboardRoutes } from "./routes/dashboard";

async function main(): Promise<void> {
  const app = Fastify({
    logger: true,
  });

  registerDashboardRoutes(app);
  registerSnapshotRoute(app);
  registerStateRoutes(app);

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
