import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

const PUBLIC_DIR = join(__dirname, "..", "..", "public");

function renderPage(): string {
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Multi-Dash</title>
  <style>
    :root {
      color-scheme: dark;
      --bg: #0f1115;
      --card-bg: #1a1d24;
      --border: #2a2e37;
      --text: #e6e8eb;
      --muted: #9aa0aa;
      --accent: #4f8cff;
      --green: #2ecc71;
      --red: #e74c3c;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      padding: 24px;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 20px;
      flex-wrap: wrap;
      gap: 12px;
    }
    h1 {
      font-size: 20px;
      margin: 0;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 13px;
      font-weight: 600;
      background: var(--card-bg);
      border: 1px solid var(--border);
    }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: var(--red);
    }
    .badge.connected .dot { background: var(--green); }
    .badge.connected { color: var(--green); }
    .badge.disconnected { color: var(--red); }
    .meta {
      color: var(--muted);
      font-size: 13px;
      margin-bottom: 20px;
    }
    .panes-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
      gap: 16px;
      margin-bottom: 28px;
    }
    .pane-card {
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .pane-card-header {
      padding: 10px 14px;
      border-bottom: 1px solid var(--border);
      font-size: 13px;
      font-weight: 600;
      color: var(--accent);
      display: flex;
      justify-content: space-between;
    }
    .pane-card pre {
      margin: 0;
      padding: 12px 14px;
      font-size: 12px;
      line-height: 1.4;
      white-space: pre-wrap;
      word-break: break-word;
      max-height: 280px;
      overflow-y: auto;
      color: var(--text);
    }
    .pane-empty {
      padding: 20px;
      color: var(--muted);
      font-size: 13px;
      text-align: center;
    }
    h2 {
      font-size: 16px;
      margin: 0 0 12px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      background: var(--card-bg);
      border: 1px solid var(--border);
      border-radius: 10px;
      overflow: hidden;
    }
    th, td {
      text-align: left;
      padding: 10px 14px;
      font-size: 13px;
      border-bottom: 1px solid var(--border);
    }
    th {
      color: var(--muted);
      font-weight: 600;
      text-transform: uppercase;
      font-size: 11px;
    }
    tr:last-child td { border-bottom: none; }
    .empty-row td {
      color: var(--muted);
      text-align: center;
      padding: 20px;
    }
  </style>
</head>
<body>
  <header>
    <h1>Multi-Dash</h1>
    <span id="connection-badge" class="badge disconnected">
      <span class="dot"></span>
      <span id="connection-label">연결 끊김</span>
    </span>
  </header>
  <div class="meta" id="last-received">마지막 수신: -</div>

  <section>
    <h2>Panes</h2>
    <div class="panes-grid" id="panes-grid">
      <div class="pane-empty">데이터를 기다리는 중...</div>
    </div>
  </section>

  <section>
    <h2>Docs</h2>
    <table>
      <thead>
        <tr>
          <th>파일명</th>
          <th>수정 시각</th>
          <th>크기</th>
        </tr>
      </thead>
      <tbody id="docs-tbody">
        <tr class="empty-row"><td colspan="3">데이터를 기다리는 중...</td></tr>
      </tbody>
    </table>
  </section>

  <script src="/dashboard.js"></script>
</body>
</html>`;
}

export function registerDashboardRoutes(app: FastifyInstance): void {
  app.get("/", async (_request: FastifyRequest, reply: FastifyReply) => {
    reply.header("Content-Type", "text/html; charset=utf-8");
    return reply.send(renderPage());
  });

  app.get("/healthz", async (_request: FastifyRequest, reply: FastifyReply) => {
    return reply.code(200).send({ ok: true });
  });

  app.get(
    "/dashboard.js",
    async (_request: FastifyRequest, reply: FastifyReply) => {
      const filePath = join(PUBLIC_DIR, "dashboard.js");
      const content = await readFile(filePath, "utf8");
      reply.header("Content-Type", "application/javascript; charset=utf-8");
      return reply.send(content);
    }
  );
}
