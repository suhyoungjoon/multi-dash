import { readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import type { DocFileInfo } from "@multi-dash/shared";
import { config } from "../config";

/**
 * Scans DOCS_DIR (non-recursive) and returns file metadata.
 * Absorbs any errors (missing dir, permission issues) and returns []
 * so a failed cycle doesn't crash the agent.
 */
export async function collectDocs(): Promise<DocFileInfo[]> {
  const docsDir = config.docsDir;
  if (!docsDir) {
    return [];
  }

  try {
    const entries = await readdir(docsDir, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile());

    const results: DocFileInfo[] = [];
    for (const file of files) {
      try {
        const fullPath = join(docsDir, file.name);
        const stats = await stat(fullPath);
        results.push({
          name: file.name,
          modifiedAt: stats.mtime.toISOString(),
          sizeBytes: stats.size,
        });
      } catch (err) {
        console.error(
          `[docs] failed to stat file ${file.name}:`,
          err instanceof Error ? err.message : err
        );
      }
    }
    return results;
  } catch (err) {
    console.error(
      `[docs] failed to read DOCS_DIR (${docsDir}):`,
      err instanceof Error ? err.message : err
    );
    return [];
  }
}
