import type { SnapshotPayload } from "@multi-dash/shared";
import { config } from "./config";
import { collectTmuxPanes } from "./collectors/tmux";
import { collectDocs } from "./collectors/docs";
import { sendSnapshot, fetchControlState } from "./sender";

const CONTROL_POLL_MS = 5000;

async function collectAndSend(): Promise<void> {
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
    `[agent] starting, agentId=${config.agentId}, server=${config.serverUrl}, tmuxSession=${config.tmuxSessionName}, docsDir=${config.docsDir}, fallbackInterval=${config.sendIntervalSeconds}s`
  );

  let lastSeenTriggerCount = -1;
  let lastCollectedAtMs = 0;

  async function tick(): Promise<void> {
    // Capture the tick's logical timestamp up front (before the control
    // fetch and any collection work runs) and reuse it as the recorded
    // "last collected" time below. Re-reading Date.now() after the async
    // collectAndSend() work completes would record a slightly later
    // timestamp each cycle; that small skew compounds against the fixed
    // CONTROL_POLL_MS tick boundaries and causes the interval to overshoot
    // by a full extra tick (e.g. a configured 10s interval drifting to 15s).
    const now = Date.now();
    const control = await fetchControlState(config.agentId);
    let didCollect = false;

    if (control) {
      if (control.triggerCount !== lastSeenTriggerCount) {
        const isFirstSeen = lastSeenTriggerCount === -1;
        lastSeenTriggerCount = control.triggerCount;
        if (!isFirstSeen) {
          console.log(
            `[agent] on-demand trigger detected (triggerCount=${control.triggerCount}), collecting now`
          );
          await collectAndSend();
          didCollect = true;
        }
      }

      if (!didCollect && !control.paused) {
        const intervalMs = control.intervalSeconds * 1000;
        if (now - lastCollectedAtMs >= intervalMs) {
          await collectAndSend();
          didCollect = true;
        }
      }

      if (control.paused && !didCollect) {
        // Paused and no trigger this tick: skip collection, but keep polling.
      }
    } else {
      // Server/network unreachable: fall back to the local configured
      // interval so monitoring continues in a degraded mode.
      const fallbackIntervalMs = config.sendIntervalSeconds * 1000;
      if (now - lastCollectedAtMs >= fallbackIntervalMs) {
        console.log("[agent] control fetch unavailable, using local fallback interval");
        await collectAndSend();
        didCollect = true;
      }
    }

    if (didCollect) {
      lastCollectedAtMs = now;
    }
  }

  tick().catch((err) => console.error("[agent] tick error:", err));

  setInterval(() => {
    tick().catch((err) => console.error("[agent] tick error:", err));
  }, CONTROL_POLL_MS);
}

main();
