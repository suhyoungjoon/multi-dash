import type { AgentState, DocFileInfo, PaneData } from "@multi-dash/shared";
import { config } from "./config";

interface InternalState {
  agentId: string;
  lastReceivedAt: string | null;
  panes: PaneData[];
  docs: DocFileInfo[];
}

const agents = new Map<string, InternalState>();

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
