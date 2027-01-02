import { useState, useEffect, useSyncExternalStore } from "react";
import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { type EnvironmentThreadShell } from "@t3tools/client-runtime/state/models";
import { runAtomCommand, squashAtomCommandFailure } from "@t3tools/client-runtime/state/runtime";
import { threadReferenceRef } from "@t3tools/client-runtime/thread-origin";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";

import { appAtomRegistry } from "../../rpc/atomRegistry";
import { useConnectedEnvironmentIds } from "../../state/environments";
import { threadRecordRead } from "../../state/orchestration";
import { createLaunchParents } from "./launchParents.logic";
import { arrangeTree, type Branch } from "./subchatTree";

type Group = { members: readonly EnvironmentThreadShell[]; group: { name: string } };

const launchParents = createLaunchParents(async (ref) => {
  const result = await runAtomCommand(
    appAtomRegistry,
    threadRecordRead,
    { environmentId: ref.environmentId, input: { threadId: ref.threadId, fields: [] } },
    // A machine that never answers must not hold its place in the queue.
    { reportFailure: false, reportDefect: false, signal: AbortSignal.timeout(15_000) },
  );
  if (result._tag === "Failure") throw squashAtomCommandFailure(result);
  const { launchedFrom } = result.value.thread;
  return launchedFrom ? threadReferenceRef(launchedFrom, ref.environmentId) : null;
});

const threadKey = (thread: EnvironmentThreadShell) =>
  scopedThreadKey(scopeThreadRef(thread.environmentId, thread.id));

export function useSubchatTree(groups: ReadonlyMap<string, Group>, route: string | null) {
  const [closed, setClosed] = useState<ReadonlySet<string>>(() => new Set());
  const candidates = [...groups.entries()].filter(([, g]) => g.group.name.startsWith("🎛"));
  const signature = JSON.stringify(
    candidates
      .flatMap(([, g]) => g.members.map((t) => scopeThreadRef(t.environmentId, t.id)))
      .sort((a, b) => scopedThreadKey(a).localeCompare(scopedThreadKey(b))),
  );
  const connected = useConnectedEnvironmentIds();
  const parentsKnown = useSyncExternalStore(launchParents.subscribe, launchParents.snapshot);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- asks the servers about threads new to a tree, or whose machine just came back
  useEffect(() => {
    const refs: ScopedThreadRef[] = JSON.parse(signature);
    launchParents.request(refs.filter((ref) => connected.includes(ref.environmentId)));
  }, [signature, connected]);
  const rows = new Map<string, Branch>();
  const order = new Map<string, string[]>();
  const parentOf = new Map<string, string>();
  const owners = new Map<string, string>();
  for (const [id, g] of candidates) {
    const keys = g.members.map(threadKey);
    const members = new Set(keys);
    const parents = new Map<string, string>();
    for (const key of keys) {
      const parent = parentsKnown.get(key);
      if (parent && members.has(parent)) {
        parents.set(key, parent);
        parentOf.set(key, parent);
      }
    }
    if (!parents.size) continue;
    const tree = arrangeTree(keys, parents, closed);
    order.set(id, [...tree.keys()]);
    for (const key of keys) owners.set(key, id);
    for (const [key, row] of tree) rows.set(key, row);
  }
  const toggle = (key: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  // Direct navigation to a hidden child reveals its branch.
  const ancestors = new Set<string>();
  let nextParent = route ? parentOf.get(route) : undefined;
  while (nextParent && !ancestors.has(nextParent)) {
    ancestors.add(nextParent);
    nextParent = parentOf.get(nextParent);
  }
  const path = JSON.stringify([...ancestors]);
  // oxlint-disable-next-line t3code/no-unreasoned-state-sync -- follows the router: opening a hidden child reveals it
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- only clears collapsed ancestors
    setClosed((prev) => {
      const open: string[] = JSON.parse(path);
      if (!open.some((k) => prev.has(k))) return prev;
      const next = new Set(prev);
      for (const key of open) next.delete(key);
      return next;
    });
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- reopening the same child must reveal it again
  }, [route, path]);
  return {
    rows,
    order,
    toggle,
    visibleKeys: (keys: readonly string[]) => {
      const seen = new Set<string>();
      return keys.flatMap((key) => {
        const group = owners.get(key);
        if (!group) return [key];
        if (seen.has(group)) return [];
        seen.add(group);
        return order.get(group) ?? [];
      });
    },
  };
}
