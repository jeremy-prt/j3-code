import { scopedThreadKey } from "@t3tools/client-runtime/environment";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

/** Threads known to have been launched from another, by scoped key; `null` when none launched them. */
export type LaunchParents = ReadonlyMap<string, string | null>;

type Lane = { queue: ScopedThreadRef[]; active: number; found: Map<string, string | null> };

const AT_ONCE_PER_ENVIRONMENT = 4;
const RETRY_DELAYS_MS = [2_000, 10_000, 60_000];

/**
 * Asks once per thread which one launched it, as that never changes. `read` rejects when it cannot
 * tell: the thread is asked again a few times, then only on the next `request` that names it.
 */
export function createLaunchParents(
  read: (ref: ScopedThreadRef) => Promise<ScopedThreadRef | null>,
) {
  let known: LaunchParents = new Map();
  const requested = new Set<string>();
  const lanes = new Map<string, Lane>();
  const failures = new Map<string, number>();
  const listeners = new Set<() => void>();

  const enqueue = (ref: ScopedThreadRef) => {
    const lane: Lane = lanes.get(ref.environmentId) ?? { queue: [], active: 0, found: new Map() };
    lanes.set(ref.environmentId, lane);
    lane.queue.push(ref);
  };

  const fail = (key: string, ref: ScopedThreadRef) => {
    const count = failures.get(key) ?? 0;
    const delay = RETRY_DELAYS_MS[count];
    if (delay === undefined) {
      failures.delete(key);
      requested.delete(key);
      return;
    }
    failures.set(key, count + 1);
    setTimeout(() => {
      enqueue(ref);
      drain(ref.environmentId);
    }, delay);
  };

  const drain = (environmentId: string) => {
    const lane = lanes.get(environmentId);
    if (!lane) return;
    while (lane.active < AT_ONCE_PER_ENVIRONMENT) {
      const ref = lane.queue.shift();
      if (!ref) break;
      const key = scopedThreadKey(ref);
      lane.active++;
      void read(ref)
        .then(
          (parent) => {
            failures.delete(key);
            lane.found.set(key, parent && scopedThreadKey(parent));
          },
          () => fail(key, ref),
        )
        .then(() => {
          lane.active--;
          drain(environmentId);
        });
    }
    // Published once the lane is idle, so a tree appears whole rather than row by row.
    if (lane.active > 0 || lane.found.size === 0) return;
    known = new Map([...known, ...lane.found]);
    lane.found.clear();
    for (const listener of listeners) listener();
  };

  return {
    request: (refs: readonly ScopedThreadRef[]) => {
      const environments = new Set<string>();
      for (const ref of refs) {
        const key = scopedThreadKey(ref);
        if (requested.has(key)) continue;
        requested.add(key);
        enqueue(ref);
        environments.add(ref.environmentId);
      }
      for (const environmentId of environments) drain(environmentId);
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    snapshot: () => known,
  };
}
