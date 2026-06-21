import type { SnapshotPayload } from "@multi-dash/shared";
import { config } from "./config";
import { collectTmuxPanes } from "./collectors/tmux";
import { collectDocs } from "./collectors/docs";
import { sendSnapshot } from "./sender";

async function runCycle(): Promise<void> {
  const [panes, docs] = await Promise.all([collectTmuxPanes(), collectDocs()]);

  const payload: SnapshotPayload = {
    agentId: config.agentId,
    collectedAt: new Date().toISOString(),
    panes,
    docs,
  };

  console.log(
    `[agent] collected ${panes.length} pane(s), ${docs.length} doc(s) at ${payload.collectedAt}`
  );

  await sendSnapshot(payload);
}

function main(): void {
  console.log(
    `[agent] starting, agentId=${config.agentId}, server=${config.serverUrl}, tmuxSession=${config.tmuxSessionName}, docsDir=${config.docsDir}, interval=${config.sendIntervalSeconds}s`
  );

  // Run immediately, then on the configured interval.
  runCycle().catch((err) => console.error("[agent] cycle error:", err));

  setInterval(() => {
    runCycle().catch((err) => console.error("[agent] cycle error:", err));
  }, config.sendIntervalSeconds * 1000);
}

main();
