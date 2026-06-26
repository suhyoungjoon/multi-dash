export interface PaneData {
  index: number;
  title: string;
  content: string;
}

export interface DocFileInfo {
  name: string;
  modifiedAt: string; // ISO
  sizeBytes: number;
}

export interface SnapshotPayload {
  agentId: string;
  collectedAt: string; // ISO
  panes: PaneData[];
  docs: DocFileInfo[];
}

export interface AgentControlState {
  paused: boolean;
  intervalSeconds: number;
  triggerCount: number;
}

export interface AgentState {
  agentId: string;
  lastReceivedAt: string | null;
  isStale: boolean;
  staleThresholdSeconds: number;
  panes: PaneData[];
  docs: DocFileInfo[];
  control: AgentControlState;
}

export interface AgentsListResponse {
  agents: AgentState[];
}

export interface SnapshotSuccessResponse {
  ok: true;
  receivedAt: string;
}

export interface ErrorResponse {
  ok: false;
  error: string;
}

export type SnapshotResponse = SnapshotSuccessResponse | ErrorResponse;
