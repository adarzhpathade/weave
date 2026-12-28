import { createHash } from "node:crypto";

/**
 * Computes a deterministic SHA-256 hash of the sorted eligible resource IDs
 * for a quiz scope.
 */
export function computeSourceHash(resourceIds: readonly string[]): string {
  const sorted = [...resourceIds].sort();
  return createHash("sha256").update(sorted.join(",")).digest("hex");
}
