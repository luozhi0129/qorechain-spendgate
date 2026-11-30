// Approval-queue persistence (original code). The queue is a plain JSON file
// the Owner reviews before signing approvals. Writes are atomic-ish: write to
// a temp file in the same directory, then rename over the target.
import { writeFileSync, renameSync, readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

export function saveQueue(path, queue, meta = {}) {
  if (!Array.isArray(queue)) throw new TypeError("queue must be an array");
  const payload = { ...meta, entries: queue };
  const tmp = join(dirname(path), `.queue-${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(payload, null, 2) + "\n", "utf8");
  renameSync(tmp, path);
  return payload;
}

export function loadQueue(path) {
  if (!existsSync(path)) return { entries: [] };
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  if (!parsed || !Array.isArray(parsed.entries)) {
    throw new Error(`queue file ${path} is malformed: entries missing`);
  }
  return parsed;
}
