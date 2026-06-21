export interface ServerConfig {
  port: number;
  apiKey: string;
  staleThresholdSeconds: number;
  nodeEnv: string;
  allowedOrigins: string[];
}

function parseConfig(env: NodeJS.ProcessEnv): ServerConfig {
  const port = Number(env.PORT) || 8080;
  const apiKey = env.API_KEY ?? "";
  const staleThresholdSeconds = Number(env.STALE_THRESHOLD_SECONDS) || 45;
  const nodeEnv = env.NODE_ENV ?? "development";
  const allowedOrigins = (env.ALLOWED_ORIGINS ?? "http://localhost:5173")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  if (!apiKey) {
    // eslint-disable-next-line no-console
    console.warn(
      "[config] WARNING: API_KEY is not set. /api/snapshot will reject all requests."
    );
  }

  return { port, apiKey, staleThresholdSeconds, nodeEnv, allowedOrigins };
}

export const config = parseConfig(process.env);
