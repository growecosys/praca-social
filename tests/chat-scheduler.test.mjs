import test from "node:test";
import assert from "node:assert/strict";
import { chatScheduler } from "../lib/chat-scheduler.ts";

function fixture(refresh) {
  const timers = new Map();
  let id = 0;
  const scheduler = chatScheduler(refresh, {
    setTimeout(fn, delay) { timers.set(++id, { fn, delay }); return id; },
    clearTimeout(key) { timers.delete(key); },
  });
  return { scheduler, timers };
}
test("no polling while hidden, immediate restart, no duplicate timers", async () => {
  let calls = 0;
  const { scheduler, timers } = fixture(async () => { calls++; return 6000; });
  await scheduler.wake();
  assert.equal(calls, 0);
  scheduler.setActive(true);
  scheduler.setActive(true);
  await Promise.resolve();
  assert.equal(calls, 1);
  assert.equal(timers.size, 1);
  scheduler.setActive(false);
  assert.equal(timers.size, 0);
  scheduler.setActive(true);
  await Promise.resolve();
  assert.equal(calls, 2);
  scheduler.dispose();
  assert.equal(timers.size, 0);
});
test("repeated refresh while busy queues one follow-up, disposal cancels scheduling", async () => {
  let done, calls = 0;
  const { scheduler, timers } = fixture(() => new Promise(resolve => { calls++; done = resolve; }));
  scheduler.setActive(true);
  await scheduler.wake();
  await scheduler.wake();
  assert.equal(calls, 1);
  done(6000);
  await Promise.resolve();
  assert.equal(timers.size, 1);
  const next = [...timers.values()][0];
  assert.equal(next.delay, 0);
  void next.fn();
  scheduler.dispose();
  done(6000);
  await Promise.resolve();
  assert.equal(timers.size, 0);
});
test("preserves backlog and retry delays and stops on revoked access", async () => {
  const delays = [20, 12000, 0];
  const { scheduler, timers } = fixture(async () => delays.shift());
  scheduler.setActive(true);
  await Promise.resolve();
  for (const delay of [20, 12000]) {
    const next = [...timers.values()][0];
    assert.equal(next.delay, delay);
    await next.fn();
  }
  assert.equal(timers.size, 0);
});
