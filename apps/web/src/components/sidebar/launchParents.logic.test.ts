import { scopedThreadKey, scopeThreadRef } from "@t3tools/client-runtime/environment";
import { EnvironmentId, ThreadId } from "@t3tools/contracts/baseSchemas";
import type { ScopedThreadRef } from "@t3tools/contracts/environment";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";

import { createLaunchParents } from "./launchParents.logic";

const ref = (environment: string, thread: string) =>
  scopeThreadRef(EnvironmentId.make(environment), ThreadId.make(thread));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const settle = () => vi.advanceTimersByTimeAsync(0);

describe("createLaunchParents", () => {
  it("asks once per thread, and remembers that a thread has no parent", async () => {
    const read = vi.fn(async ({ environmentId, threadId }: ScopedThreadRef) =>
      threadId === "child" ? ref(environmentId, "parent") : null,
    );
    const parents = createLaunchParents(read);
    const refs = [ref("mac", "parent"), ref("mac", "child")];
    parents.request(refs);
    parents.request(refs);
    await settle();
    parents.request(refs);
    await settle();
    expect(read).toHaveBeenCalledTimes(2);
    expect([...parents.snapshot()]).toEqual([
      [scopedThreadKey(refs[0]!), null],
      [scopedThreadKey(refs[1]!), scopedThreadKey(refs[0]!)],
    ]);
  });

  it("keeps two environments with the same thread id apart", async () => {
    const parents = createLaunchParents(async ({ environmentId }) =>
      environmentId === "mac" ? ref("mac", "parent") : null,
    );
    parents.request([ref("mac", "child"), ref("server", "child")]);
    await settle();
    expect(parents.snapshot().get(scopedThreadKey(ref("mac", "child")))).toBe(
      scopedThreadKey(ref("mac", "parent")),
    );
    expect(parents.snapshot().get(scopedThreadKey(ref("server", "child")))).toBeNull();
  });

  it("keeps what it knows while a new thread is read", async () => {
    let answer = (_parent: null) => {};
    const read = vi
      .fn<(ref: ScopedThreadRef) => Promise<ScopedThreadRef | null>>()
      .mockResolvedValueOnce(ref("mac", "parent"))
      .mockReturnValueOnce(new Promise((resolve) => void (answer = resolve)));
    const parents = createLaunchParents(read);
    parents.request([ref("mac", "first")]);
    await settle();
    const before = parents.snapshot();
    const changed = vi.fn();
    parents.subscribe(changed);
    parents.request([ref("mac", "first"), ref("mac", "second")]);
    await settle();
    expect(parents.snapshot()).toBe(before);
    answer(null);
    await settle();
    expect(changed).toHaveBeenCalledTimes(1);
    expect(parents.snapshot().size).toBe(2);
  });

  it("retries a failure a few times, then waits for the next request", async () => {
    const read = vi.fn(async (): Promise<ScopedThreadRef | null> => {
      throw new Error("offline");
    });
    const parents = createLaunchParents(read);
    const refs = [ref("mac", "child")];
    parents.request(refs);
    await settle();
    parents.request(refs);
    await settle();
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60 * 60_000);
    expect(read).toHaveBeenCalledTimes(4);
    expect(parents.snapshot().size).toBe(0);

    read.mockResolvedValue(null);
    parents.request(refs);
    await settle();
    expect(read).toHaveBeenCalledTimes(5);
    expect(parents.snapshot().get(scopedThreadKey(refs[0]!))).toBeNull();
  });

  it("reads few threads at once, and a stuck environment does not hold another", async () => {
    const waiting: Array<() => void> = [];
    const read = vi.fn(
      (_ref: ScopedThreadRef) =>
        new Promise<null>((resolve) => void waiting.push(() => resolve(null))),
    );
    const parents = createLaunchParents((thread) =>
      thread.environmentId === "stuck" ? new Promise(() => {}) : read(thread),
    );
    const many = (environment: string) =>
      Array.from({ length: 20 }, (_, index) => ref(environment, `thread-${index}`));
    parents.request([...many("stuck"), ...many("mac")]);
    for (let answered = 0; answered < 20; answered++) {
      expect(read).toHaveBeenCalledTimes(Math.min(answered + 4, 20));
      waiting[answered]!();
      await settle();
    }
    expect(parents.snapshot().size).toBe(20);
  });
});
