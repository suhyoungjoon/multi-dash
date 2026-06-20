import { execFile } from "node:child_process";
import { promisify } from "node:util";
import type { PaneData } from "@multi-dash/shared";
import { config } from "../config";

const execFileAsync = promisify(execFile);

interface PaneListEntry {
  index: number;
  title: string;
}

async function listPanes(sessionName: string): Promise<PaneListEntry[]> {
  const { stdout } = await execFileAsync("tmux", [
    "list-panes",
    "-t",
    sessionName,
    "-F",
    "#{pane_index}\t#{pane_title}",
  ]);

  return stdout
    .split("\n")
    .filter((line) => line.trim().length > 0)
    .map((line) => {
      const [indexStr, ...titleParts] = line.split("\t");
      return {
        index: Number(indexStr),
        title: titleParts.join("\t") || `pane ${indexStr}`,
      };
    });
}

async function capturePane(sessionName: string, index: number): Promise<string> {
  const { stdout } = await execFileAsync("tmux", [
    "capture-pane",
    "-p",
    "-t",
    `${sessionName}.${index}`,
  ]);
  return stdout;
}

/**
 * Collects tmux pane content for the configured session.
 * If the tmux server isn't running, the session doesn't exist, or any
 * other tmux error occurs, this absorbs the error, logs it, and returns
 * an empty array so the cycle can continue (the caller retries next tick).
 */
export async function collectTmuxPanes(): Promise<PaneData[]> {
  const sessionName = config.tmuxSessionName;

  try {
    const panes = await listPanes(sessionName);

    const results: PaneData[] = [];
    for (const pane of panes) {
      try {
        const content = await capturePane(sessionName, pane.index);
        results.push({
          index: pane.index,
          title: pane.title,
          content,
        });
      } catch (err) {
        console.error(
          `[tmux] failed to capture pane ${pane.index}:`,
          err instanceof Error ? err.message : err
        );
      }
    }
    return results;
  } catch (err) {
    console.error(
      "[tmux] failed to list panes (tmux server/session may not exist):",
      err instanceof Error ? err.message : err
    );
    return [];
  }
}
