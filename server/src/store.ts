import type { AgentControlState, AgentState, DocFileInfo, PaneData } from "@multi-dash/shared";
import { config } from "./config";

interface InternalState {
  agentId: string;
  lastReceivedAt: string | null;
  panes: PaneData[];
  docs: DocFileInfo[];
}

const agents = new Map<string, InternalState>();

const MIN_INTERVAL_SECONDS = 5;
const MAX_INTERVAL_SECONDS = 600;

function defaultControlState(): AgentControlState {
  return { paused: false, intervalSeconds: 10, triggerCount: 0 };
}

const controlStates = new Map<string, AgentControlState>();

/**
 * Returns the control state for an agent, creating it with defaults
 * (lazily) on first access so polling/control endpoints work even
 * before the agent has ever sent a snapshot.
 */
export function getControlState(agentId: string): AgentControlState {
  let state = controlStates.get(agentId);
  if (!state) {
    state = defaultControlState();
    controlStates.set(agentId, state);
  }
  return state;
}

export interface ControlStateUpdate {
  paused?: boolean;
  intervalSeconds?: number;
}

export class InvalidControlUpdateError extends Error {}

export function updateControlState(
  agentId: string,
  partial: ControlStateUpdate
): AgentControlState {
  const current = getControlState(agentId);

  let intervalSeconds = current.intervalSeconds;
  if (partial.intervalSeconds !== undefined) {
    if (
      typeof partial.intervalSeconds !== "number" ||
      !Number.isFinite(partial.intervalSeconds) ||
      partial.intervalSeconds < MIN_INTERVAL_SECONDS ||
      partial.intervalSeconds > MAX_INTERVAL_SECONDS
    ) {
      throw new InvalidControlUpdateError(
        `intervalSeconds must be a number between ${MIN_INTERVAL_SECONDS} and ${MAX_INTERVAL_SECONDS}`
      );
    }
    intervalSeconds = partial.intervalSeconds;
  }

  let paused = current.paused;
  if (partial.paused !== undefined) {
    if (typeof partial.paused !== "boolean") {
      throw new InvalidControlUpdateError("paused must be a boolean");
    }
    paused = partial.paused;
  }

  const updated: AgentControlState = {
    paused,
    intervalSeconds,
    triggerCount: current.triggerCount,
  };
  controlStates.set(agentId, updated);
  return updated;
}

export function bumpTrigger(agentId: string): AgentControlState {
  const current = getControlState(agentId);
  const updated: AgentControlState = {
    ...current,
    triggerCount: current.triggerCount + 1,
  };
  controlStates.set(agentId, updated);
  return updated;
}

export function updateState(
  agentId: string,
  panes: PaneData[],
  docs: DocFileInfo[]
): string {
  const receivedAt = new Date().toISOString();
  agents.set(agentId, {
    agentId,
    lastReceivedAt: receivedAt,
    panes,
    docs,
  });
  return receivedAt;
}

export function deriveIsStale(lastReceivedAt: string | null): boolean {
  if (lastReceivedAt === null) {
    return true;
  }
  const elapsedMs = Date.now() - new Date(lastReceivedAt).getTime();
  return elapsedMs > config.staleThresholdSeconds * 1000;
}

function toAgentState(internal: InternalState): AgentState {
  return {
    agentId: internal.agentId,
    lastReceivedAt: internal.lastReceivedAt,
    isStale: deriveIsStale(internal.lastReceivedAt),
    staleThresholdSeconds: config.staleThresholdSeconds,
    panes: internal.panes,
    docs: internal.docs,
    control: getControlState(internal.agentId),
  };
}

export function getAgentState(agentId: string): AgentState | null {
  const internal = agents.get(agentId);
  if (!internal) {
    return null;
  }
  return toAgentState(internal);
}

export function getAllAgentStates(): AgentState[] {
  return Array.from(agents.values()).map(toAgentState);
}
