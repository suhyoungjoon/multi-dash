import type { DocFileInfo, PaneData, StateResponse } from "@multi-dash/shared";
import { config } from "./config";

interface InternalState {
  lastReceivedAt: string | null;
  panes: PaneData[];
  docs: DocFileInfo[];
}

const state: InternalState = {
  lastReceivedAt: null,
  panes: [],
  docs: [],
};

export function updateState(panes: PaneData[], docs: DocFileInfo[]): string {
  const receivedAt = new Date().toISOString();
  state.lastReceivedAt = receivedAt;
  state.panes = panes;
  state.docs = docs;
  return receivedAt;
}

export function deriveIsStale(lastReceivedAt: string | null): boolean {
  if (lastReceivedAt === null) {
    return true;
  }
  const elapsedMs = Date.now() - new Date(lastReceivedAt).getTime();
  return elapsedMs > config.staleThresholdSeconds * 1000;
}

export function getState(): StateResponse {
  return {
    lastReceivedAt: state.lastReceivedAt,
    isStale: deriveIsStale(state.lastReceivedAt),
    staleThresholdSeconds: config.staleThresholdSeconds,
    panes: state.panes,
    docs: state.docs,
  };
}
