export interface AgentConfig {
  agentId: string;
  serverUrl: string;
  apiKey: string;
  tmuxSessionName: string;
  docsDir: string;
  sendIntervalSeconds: number;
  requestTimeoutMs: number;
}

function parseConfig(env: NodeJS.ProcessEnv): AgentConfig {
  const agentId = env.AGENT_ID ?? "macbook-1";
  const serverUrl = env.SERVER_URL ?? "http://localhost:8080";
  const apiKey = env.API_KEY ?? "";
  const tmuxSessionName = env.TMUX_SESSION_NAME ?? "main";
  const docsDir = env.DOCS_DIR ?? "";
  const sendIntervalSeconds = Number(env.SEND_INTERVAL_SECONDS) || 10;
  const requestTimeoutMs = Number(env.REQUEST_TIMEOUT_MS) || 5000;

  if (!apiKey) {
    // eslint-disable-next-line no-console
    console.warn("[config] WARNING: API_KEY is not set. Server will reject snapshots.");
  }
  if (!docsDir) {
    // eslint-disable-next-line no-console
    console.warn("[config] WARNING: DOCS_DIR is not set. Docs collection will be skipped.");
  }

  return {
    agentId,
    serverUrl,
    apiKey,
    tmuxSessionName,
    docsDir,
    sendIntervalSeconds,
    requestTimeoutMs,
  };
}

export const config = parseConfig(process.env);
