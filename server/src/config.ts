export interface ServerConfig {
  port: number;
  apiKey: string;
  staleThresholdSeconds: number;
  nodeEnv: string;
}

function parseConfig(env: NodeJS.ProcessEnv): ServerConfig {
  const port = Number(env.PORT) || 8080;
  const apiKey = env.API_KEY ?? "";
  const staleThresholdSeconds = Number(env.STALE_THRESHOLD_SECONDS) || 45;
  const nodeEnv = env.NODE_ENV ?? "development";

  if (!apiKey) {
    // eslint-disable-next-line no-console
    console.warn(
      "[config] WARNING: API_KEY is not set. /api/snapshot will reject all requests."
    );
  }

  return { port, apiKey, staleThresholdSeconds, nodeEnv };
}

export const config = parseConfig(process.env);
